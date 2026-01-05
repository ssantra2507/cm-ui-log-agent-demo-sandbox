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
  effect,
} from '@angular/core';
import { FormArray, FormBuilder, FormGroup, UntypedFormArray, UntypedFormGroup, Validators } from '@angular/forms';
import { Router, ActivatedRoute, Route, RouteReuseStrategy } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { SelectFirstInvalidDirective } from 'src/cm-core/directives/select-first-invalid.directive';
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
  DictFilter,
  Dictionary,
  HCMService,
  UserFormForm,
  CoreService as ApiCoreService,
  HCMSupport,
  HCMSupportHCMExtendedScreen,
  HCMSupportHCMExtendSupportScreen,
  HCMSupportPatientSupportServices,
  HCMFilterAgencyExtendedData,
  MidasFunctions,
  HCMSupportCertificationPayer,
  DictTerm,
  AccessLogAction,
  ReporTrackDocumentListQuery,
  ReporTrackDocumentListItem,
} from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { BehaviorSubject, delay, filter, map, Subscription, take, tap } from 'rxjs';
import { CommentsObj } from 'src/cm-model/sidebarComments';
import { CommonModule, DatePipe, UpperCasePipe } from '@angular/common';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import {
  MessageComponent,
  MessageIcon,
  MessageButtonType,
  MessageAction,
} from 'src/cm-core/modal/message/message.component';
import { DocumentListComponent } from 'src/cm-app/app/ui/document-list/document-list.component';
import { Location } from '@angular/common';
import { ModuleInfo } from 'src/cm-model/documen-generate';
import { GenerateDocumentsComponent } from 'src/cm-app/app/ui/generate-documents/generate-documents.component';
import { DocumentService } from 'src/cm-services/core/document.service';
import { warningMessages } from 'src/cm-core/classes/constant';
import { NavigatePillsService } from 'src/cm-services/app/navigate-pills.service';
import { Patient } from 'src/cm-model/patient';
import { PatientInfo } from 'src/cm-model/patient-info.model';
import { routeAction } from 'src/cm-app/app/ui/list-dropdown/list-dropdown.component';
import { UserFieldsComponent } from 'src/cm-core/tabcomponents/user-fields/user-fields.component';
import { HCMSupportServicesStorageEntity, HCMSupportServicesTabs } from 'src/cm-model/case-management';
import { getSupportServiceTabReferences, HCMSupportTabs, supportServiceSubTabs } from 'src/cm-model/hcm-model';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { FooterComponent } from '../support-services-entry/footer/footer.component';
import { HeaderComponent } from '../support-services-entry/header/header.component';
import { GeneralTabComponent } from '../support-services-entry/general-tab/general-tab.component';
import { SeriesGeneralComponent } from '../support-services-entry/series/series-general/series-general.component';
import { CmCaseManagementService } from '../cm-case-management.service';
import { TabNames } from '../concurrent-review-entry/concurrent-review-entry.component';

export interface ISymplListOption {
  key: number;
  text: string;
  secondaryText: string;
  icon: string;
}

@Component({
  selector: 'cm-app-support-services-entry',
  standalone: true,
  imports: [
    CommonModule,
    NgxSpinnerModule,
    CmCoreModule,
    FooterComponent,
    HeaderComponent,
    GeneralTabComponent,
    UpperCasePipe,
    SeriesGeneralComponent,
    SelectFirstInvalidDirective,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './support-services-entry.component.html',
  styleUrl: './support-services-entry.component.scss',
  providers: [DatePipe],
})
export class SupportServicesEntryComponent
  extends ModuleComponent<HCMSupport, HCMSupportServicesStorageEntity>
  implements OnInit, OnDestroy, AfterViewInit
{
  @ViewChild('seriesUserFieldsTab') seriesUserFields: UserFieldsComponent;
  @ViewChild('episodeUserFieldsTab') episodeUserFieldsTab: UserFieldsComponent;
  /**Generate Document button related  */
  @ViewChild(GenerateDocumentsComponent) generateDocumentsComponent!: GenerateDocumentsComponent;
  @ViewChild(HeaderComponent) headerComponent!: HeaderComponent;
  @ViewChild(DocumentListComponent) documentListComponent!: DocumentListComponent;
  /** Container for the episode user fields form */
  public episodeExtScreenData: UserFormForm = {};
  /** Container for the series user fields form */
  public seriesExtScreenData: UserFormForm = {};
  private IschkSaveValidation: boolean;
  public isAccordionExpanded = {
    detailsAccordion: true,
    seriesDetailsAccordion: false,
  };
  public isTabDevice: boolean;
  public multiSelectData = {
    SupportServices: [],
  };
  public status: string = 'New';
  public sidebarEnabled: boolean = false;
  public saveClicked: boolean = false;
  private saved: boolean = false;
  public symplrAccordionState: number | number[] = [0];
  public saveBtnDisabledStatus: boolean;
  public patientData: Patient;
  public disableExtFields: Boolean = true;
  disableStatus: boolean = false;
  public edit: boolean = false;
  focusInvalidInEntry = false;
  public Files = {
    File: { OID: 0, Code: '', Name: '' },
  };
  private saveAndCloseStatus: boolean = false;

  public documentGenerateSelectied: string = null;
  public functionCodeDocumentList: MidasFunctions;
  public documentLength: number = 0;
  public valueData: ReporTrackDocumentListQuery;
  public countEffect: EffectRef;
  public documentSidebarEnabled: boolean = false;
  public theDocumentData: ReporTrackDocumentListItem[] = [];
  moduleInfo: ModuleInfo;

  public lastCommentStatus: boolean = false;
  private hasOldComments: boolean = false;
  public patientInfo: PatientInfo | null = null;
  public isDOMReady = new BehaviorSubject<boolean>(false);
  public readOnlyUser: boolean = false;
  public episodeIDFromParent;
  public selectedTabIndex: number = 1;
  public storageData: boolean = false;
  listReviews: ISymplListOption[];
  formIdentifier = {
    functionCode: '',
    patientOID: 0,
    encounterOID: 0,
    episodeOID: 0,
  };
  disableFieldsOnCompleteStatus: boolean;
  loadData: HCMSupportHCMExtendSupportScreen;
  theModel: HCMSupportPatientSupportServices;

  public payerCertification: Array<HCMSupportCertificationPayer>;
  public payerPrincipal: DictTerm;

  private agencyCheckboxType: boolean = false;
  private agencyCheckboxService: boolean = false;
  private agencyCheckboxRegion: boolean = false;
  private agencyCheckboxPayer: boolean = false;
  episodeLockID: number;
  public supportaccesslogID: number;
  valueChangeSub: Subscription;
  loadForm: boolean = false;
  public isInvalidDocSidebar: boolean = false;
  public lastDocumentStatus: boolean = false;
  public isDoclistOpen: boolean = false;
  constructor(
    authenticationService: AuthenticationService,
    private apiCoreService: ApiCoreService,
    private datePipe: DatePipe,
    patientService: PatientService,
    fb: FormBuilder,
    router: Router,
    route: ActivatedRoute,
    toastr: ToastrService,
    modalService: BsModalService,
    private cmCaseManagementService: CmCaseManagementService,
    openItemsService: OpenitemsService,
    customValidators: CMValidators,
    private navigationPillsService: NavigatePillsService,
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
    private hcmApiService: HCMService,
    private dictionaryService: DictionaryService,
    private worklistService: WorklistService,
    private location: Location,
    private uiControlService?: UIControlComponentService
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
      CMFunctionsTree.SupportServices,
      helpService,
      toastService
    );
    this.countEffect = effect(() => {
      const triggerCount = this.coreService.countOfDocument();
      if (triggerCount) {
        this.countOfList(this.valueData);
      }
    });
    this.formName = 'Support Services';
    this.isTabDevice = isIOSDevice();
    this.episodeIDFromParent = this.router.getCurrentNavigation()?.extras?.state?.navParams?.episodeOID;
  }

  public async ngOnInit() {
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    await this.beforeOnInit();

    this.getSecureComments();
    if (this.navigationPillsService.fromNewReview) {
      if ((this.theForm?.dirty || this.isDirty) && this.episodeOID !== 0) {
        this.closeOption();
      } else {
        this.episodeOID = this.navigationPillsService.reviewHistoryEpisodeOID;
        this.loadTheData();
        this.rewriteURL();
        if (this.status === 'New' && this.episodeOID === 0) {
          setTimeout(() => {
            this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
            this.theForm?.markAsPristine();
          }, 0);
        }
      }
      this.navigationPillsService.fromNewReview = false;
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
    this.storageKey = `docList_${this.patientOID}_${this.encounterOID}_${this.episodeOID}`;
    this.functionCodeDocumentList = this.functionCode;
    if (this.functionCode.endsWith('I')) {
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
      this.countOfList(this.valueData);
    }
    window.addEventListener('storage', this.storageListener);

    this.MandatorySiteParameter();
    this.formIdentifier = {
      functionCode: this.functionCode,
      patientOID: this.patientOID,
      encounterOID: this.encounterOID,
      episodeOID: this.episodeOID,
    };
    this.subSink.sink = this.theForm.get('ReferralStatus').valueChanges.subscribe((value) => {
      this.theForm.get('Status').setValue(value);
    });
  }

  ngAfterViewInit() {
    setTimeout(() => {
      this.registerForSidebarDocument();
      this.sidebarCommentService?.setDocumentSidebarStatus(false);
    });
    setTimeout(() => {
      if (this.sidebarEnabled) {
        this.sidebarCommentService.setCommentSidebarStatus(true);
      }
      this.registerForSidebarComments();
      this.rulesService.setValidationDisplayStatus(true);
      this.rulesService.setclikedsaveformStatus(true);
      if (this.theForm) {
        Object.values(this.theForm.controls).forEach((control) => {
          const errors = control?.errors;
          //Only mark as touched if the error is "required"
          if (errors?.required) {
            control.markAsTouched();
            control.updateValueAndValidity();
          }
        });
      }
    }, 250);
  }

  ngOnDestroy(): void {
    this.lastCommentStatus = this.sidebarEnabled;
    this.lastDocumentStatus = this.documentSidebarEnabled;
    this.sidebarCommentService.setCommentSidebarStatus(false);
    this.sidebarCommentService.setDocumentSidebarStatus(false);
    this.isDoclistOpen = false;
    super.ngOnDestroy();
    this.subSink.unsubscribe();
    this.countEffect.destroy();
    window.removeEventListener('storage', this.storageListener);
    this.valueChangeSub?.unsubscribe();

    this.coreService.countOfDocument?.set(false);
    if (this.finalCleanUpForDocList) {
      this.onClosePillRemoveDocDetails(this.storageKey);
    }
  }

  getReviews(reviews) {
    return reviews?.map((element) => {
      return {
        key: element?.OID,
        text: element?.ServiceType?.Name,
        secondaryText: element?.DateEntered,
        icon: element?.Completed === false ? 'si-circle-dashed' : 'si-check-circle',
      };
    }) as ISymplListOption[];
  }
  protected getReactiveForm(): FormGroup {
    return this.fb.group({
      ActualStartDate: ['', [this.customValidators?.dateSyntaxValidator()]],
      Agency: [this.emptyDictEntry],
      AgencyStatus: [this.emptyDictEntry],
      AnticipatedStartDate: ['', [this.customValidators?.dateSyntaxValidator()]],
      AssignedBedType: [this.emptyDictEntry],
      AssignedLevelOfCare: [this.emptyDictEntry],
      CaseHours: ['', [this.customValidators?.decimalValidator(), this.customValidators?.noInvalidCacheCharacters()]],
      CaseWorker: [this.emptyDictEntry],
      Completed: [''],
      ExternalSourceDate: ['', [this.customValidators?.dateSyntaxValidator()]],
      ExternalSourceTime: ['', [this.customValidators?.validateTime()]],
      DateEntered: ['', [this.customValidators?.dateSyntaxValidator(), Validators.required]],
      DateOfService: ['', [this.customValidators?.dateSyntaxValidator()]],
      FrequencyOfService: ['', this.customValidators?.noInvalidCacheCharacters()],
      MinimalNavigatorData: ['', this.customValidators?.noInvalidCacheCharacters()],
      Payer: [this.emptyDictEntry],
      ServiceRegion: [this.emptyDictEntry],
      ServiceType: ['', [this.customValidators?.dictionaryRequiredValidator(), Validators.required]],
      SupportComments: ['', this.customValidators?.noInvalidCacheCharacters()],
      SupportServices: this.fb.array(
        [
          this.fb.group({
            SupportService: [this.emptyDictEntry],
          }),
        ],
        [this.customValidators?.noDuplicateValidator('SupportService')]
      ),
      TimeOfService: ['', [this.customValidators?.validateTime()]],
      ReferralStatus: [this.emptyDictEntry],
      Files: this.fb.array([{ File: { OID: 0, Code: '', Name: '' } }]),

      // Additional controls only added for static rules execution
      Status: [this.emptyDictEntry],
    });
  }

  protected cleanUpForm(): void {}

  protected getTabReferences(): { ByField; ByTab? } {
    /* eslint-disable  @typescript-eslint/no-unsafe-return */
    return getSupportServiceTabReferences();
  }

  public getDataToStore(): string | HCMSupportServicesStorageEntity {
    this.updateModelFromForm();
    const existingData = JSON.parse(sessionStorage.getItem(this.storageKey) || '{}');
    return {
      theData: this.theData,
      patient: this.patient,
      seriesExtScreenData: this.seriesUserFields?.userFieldsData(),
      episodeExtScreenData: this.episodeExtScreenData,
      patientOID: this.patientOID,
      status: this.status,
      isInquiryMode: this.isInquiryMode,
      readOnlyUser: this.readOnlyUser,
      commentSidebarState: this.lastCommentStatus,
      edit: this.edit,
      disableFieldsOnCompleteStatus: this.status === 'Completed' && this.edit === false ? true : false,
      accordionState: {
        detailsAccordion: this.isAccordionExpanded?.detailsAccordion,
        seriesAccordion: this.isAccordionExpanded?.seriesDetailsAccordion,
        symplrAccordionState: Array.isArray(this.symplrAccordionState)
          ? this.symplrAccordionState
          : [this.symplrAccordionState],
      },
      selectedTabIndex: this.selectedTabIndex,
      isDirty: this.theForm.dirty,
      extraUserfieldIds: this.userFieldExtraKeys,
      loadData: this.loadData,
      documentSidebarState: this.lastDocumentStatus,
      isInvalidDocSidebar: existingData.invalidPage ? true : false,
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

    this.subSink.sink = this.coreService
      ?.getSecureComment('HCMSUPPORT_PATIENTSUPPORTSERVICES.SUPPORTCOMMENTS')
      .subscribe({
        next: (response) => {
          this.secureComments = response?.Secured;
        },
        error: (err) => console.log(err),
      });
  }

  editReview() {
    this.edit = !this.edit;
    this.saveBtnDisabledStatus = false;
    this.disableFieldsOnCompleteStatus = false;
    this.theForm.enable();
    this.registerForSidebarComments();
    this.registerForSidebarDocument();
    this.retriggerUF = true;
    this.uiControlService?.setRetrigger('episodeSupportUserFields');
    this.saveClicked = false;
    this.loadForm = false;
    this.valueChangeSub = this.theForm.valueChanges.subscribe((item) => {
      if (item) {
        this.theForm.markAsTouched();
        this.theForm.markAsDirty();
      }
    });
  }

  protected assignDataFromStorage(storedData: HCMSupportServicesStorageEntity) {
    this.subSink.sink = this.openItemsService?.pillCloseEvent?.subscribe((event: closePillEventData) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm(this.theForm, this.theData, this.accessLog, event.closeDirtyForm);
      }
    });
    if (storedData) {
      this.patient = storedData?.patient;
      this.patientOID = storedData?.patientOID;
      this.isInquiryMode = storedData?.isInquiryMode;
      this.patientService?.setPatient(this.patient);
      this.theData = storedData?.theData;
      this.status = storedData?.status;
      this.readOnlyUser = storedData?.readOnlyUser;
      this.multiSelectData.SupportServices = storedData?.theData?.SupportServices;
      this.seriesExtScreenData = storedData?.seriesExtScreenData;
      this.episodeExtScreenData = storedData?.episodeExtScreenData;
      this.sidebarEnabled = storedData?.commentSidebarState ?? false;
      this.edit = storedData?.edit;
      this.disableFieldsOnCompleteStatus = storedData?.disableFieldsOnCompleteStatus;
      this.isAccordionExpanded.seriesDetailsAccordion = storedData?.accordionState?.seriesAccordion;
      this.isAccordionExpanded.detailsAccordion = storedData?.accordionState?.detailsAccordion;
      this.symplrAccordionState = storedData?.accordionState?.symplrAccordionState;
      this.userFieldExtraKeys = storedData?.extraUserfieldIds;
      this.selectedTabIndex = storedData?.selectedTabIndex;
      this.loadData = storedData?.loadData;
      this.saveBtnDisabledStatus = this.status === 'Completed' && this.edit === false ? true : false;
      this.payerCertification = storedData?.loadData?.Data?.PayerCertification;
      this.storageData = true;
      this.documentSidebarEnabled = storedData?.documentSidebarState ?? false;
      this.isInvalidDocSidebar = storedData.isInvalidDocSidebar;
      if (this.isInvalidDocSidebar || this.documentSidebarEnabled) {
        this.sidebarCommentService.setDocumentSidebarStatus(this.documentSidebarEnabled);
        this.isDoclistOpen = true;
      }
    }
  }

  public selectedTabWithInfo(event) {
    this.cmCaseManagementService.setIsTabSwitched(event?.detail?.name);
    this.selectedTabIndex = event?.detail.index + 1;
  }

  protected onAssignedField(fromStorage?: boolean): void {
    this.assignArrayValueToTemplate('Files', this.Files);
    this.theForm.patchValue(this.theData);

    this.setInquiryMode(this.theData, this.moduleFunction?.IDView, this.moduleFunction?.IDEdit, this.theForm);
    if ((this.status !== 'New' && (this.episodeOID !== 0 || this.episodeOID !== null)) || fromStorage) {
      super.onAssignedField(fromStorage);
    }
  }

  protected assignArrayValueToTemplate(propertyName: string, propertyTemplate, nestedTemplate = false): void {
    if (this.theData) {
      const formArray = this.theForm?.get(propertyName) as UntypedFormArray;
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion
      for (let i = 0; i < this.theData[propertyName as string]?.length; i++) {
        formArray.push(this.fb.group(propertyTemplate));
      }
    }
  }
  updateFormData() {
    if (this.theData.PatientSupportServices?.length) {
      const filterData = this.theData.PatientSupportServices?.filter((item) => item.OID === Number(this.episodeOID));
      let fileFA = this.theForm.get('Files') as FormArray;
      if (filterData[0]?.Files) {
        for (let i = 1; i < filterData[0].Files?.length; i++) {
          fileFA?.push(
            this.fb.group({
              File: { OID: 0, Code: '', Name: '' },
            })
          );
        }
      }
      this.theForm?.patchValue(filterData[0]);
      fileFA.clear();
    }
  }
  protected loadTheData() {
    this.episodeOID = this.episodeIDFromParent ?? this.episodeOID;
    this.subSink.sink = this.hcmApiService
      ?.getHCMSupport(this.encounterOID, this.episodeOID ?? 0, this.isInquiryMode)
      .subscribe((response: HCMSupportHCMExtendSupportScreen) => {
        this.loadData = response;
        this.episodeLockID = response.Data.LockID;
        let tempLockID = 0;
        if (this.theData?.LockID !== 0) {
          tempLockID = this.theData?.LockID;
        }
        this.payerCertification = response?.Data?.PayerCertification;
        this.payerPrincipal = response?.Data?.PayerPrincipal;
        this.theForm.controls.Payer.setValue(this.payerPrincipal);
        this.theData = response?.Data;
        if (this.theData?.LockID === 0 && tempLockID !== 0) this.theData.LockID = tempLockID;
        this.openItemsService.setItemLockId(this.footerItemIndex, this.theData.LockID);
        if (this.episodeOID !== 0) {
          this.userFieldExtraKeys[0] = response?.Data?.PatientSupportServices[0]?.EpisodeExtScreenID;
          this.theData = { ...this.theData, ...response?.Data?.PatientSupportServices[0] };
          this.multiSelectData.SupportServices = response?.Data?.PatientSupportServices[0]?.SupportServices;
          this.theForm.patchValue(this.theData);
          this.theForm.markAsPristine();
          this.theForm.markAsUntouched();
          this.spinner.hide();
          const formStatus = response?.Data?.PatientSupportServices[0]?.Completed;
          const dateEntered = response?.Data?.PatientSupportServices[0]?.DateEntered;
          this.status = formStatus ? 'Completed' : 'Incomplete';
          this.saveBtnDisabledStatus = this.status === 'Completed';
          if (!this.isInquiryMode) {
            if (this.status === 'Completed' && !this.edit) {
              this.disableFieldsOnCompleteStatus = true;
            } else {
              this.disableFieldsOnCompleteStatus = false;
            }
            this.loadForm = this.status === 'Incomplete' ? false : true;
          } else {
            this.disableFieldsOnCompleteStatus = true;
            //check if user has readOnlyAccess--if isinquirymode is true and form is not locked, then do not show form locked message
            if (this.theData.LockID !== 0 && this.theData.LockID !== undefined) {
              this.readOnlyUser = true;
            }
          }
          if (formStatus) {
            if (this.disableFieldsOnCompleteStatus || this.isInquiryMode) {
              setTimeout(() => {
                this.theForm.disable();
              }, 0);
            }
          } else {
            this.theForm.enable();
          }
          this.updateFormData();
          if (this.retriggerUF) {
            this.uiControlService?.setRetrigger('episodeUserFields');
            this.retriggerUF = false;
          }
        } else {
          this.theForm.patchValue(this.theData || {});
          this.theForm.markAsPristine();
          this.theForm.markAsUntouched();
          this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
          this.saveClicked = false;
          this.loadForm = false;
          this.spinner.hide();
        }

        this.seriesExtScreenData = {};
        this.episodeExtScreenData = {};
        setTimeout(() => {
          this.seriesExtScreenData = response?.SeriesExtendedScreenData;
          this.episodeExtScreenData = response?.EpisodeExtendedScreenData;

          this.valueChangeSub?.unsubscribe();
          this.valueChangeSub = this.theForm?.valueChanges.subscribe(() => {
            if (this.theForm?.dirty) {
              this.openItemsService?.setItemIsDirty(this.footerItemIndex, true);
            } else {
              this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
            }
          });

          if (this.episodeOID === 0) {
            this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
            this.theForm?.markAsPristine();
          }
        }, 10);
        /**
         * Add the extended screen ID for episode userfields..
         * Required for static rules to work in case of multiple user fields.
         * If episodeOID is 0, add the default provided in response. Else, add from theData?.PatientSupportServices[episode].EpisodeExtScreenID
         */
        if (!this.episodeOID) {
          this.userFieldExtraKeys.push(response.defaultEpisodeExtScreenID);
        }
        if (this.status !== 'New' && this.episodeOID !== 0 && this.formState === undefined) {
          this.assignFields(false);
        }
      });
    this.patientData = this.patient;
  }

  /** Save Form: Changes Status value to differentiate b/w Save&close and save&continue
   * @param status - true or false
   */
  public async saveForm(status: boolean = false) {
    this.issubtabUserFieldTabInvalid = false;
    this.updateModelFromForm();
    this.beforeSave();
    this.saveAndCloseStatus = status;
    this.closeEvent = status ? 'SaveClose' : status === null ? 'SaveAddEntry' : 'Save';
    this.saveClicked = true;
    this.spinner?.hide();
    this.rulesService.setclikedsaveformStatus(true);

    // Check for DocumentComment validation errors using document-list component
    const documentValidation = this.documentListComponent?.validateDocumentComments() || {
      hasError: false,
      firstErrorIndex: -1,
    };
    const hasDocumentCommentError = documentValidation.hasError;

    if (
      this.theForm?.valid &&
      this.child?.theForm?.valid &&
      !this.validateMultiplUserFields() &&
      !hasDocumentCommentError &&
      (await this.chkAgencyFilterValidation())
    ) {
      this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
      this.saveData();
      this.removeWarning();
    } else {
      this.documentGenerateSelectied = null; // reset document generation selection to null
      this.submittedInvalid = true;
      this.processInvalidSave(HCMSupportTabs);
      this.subTabValidation(supportServiceSubTabs, true);
      this.ErrorAccordionSettings();
      this.focusInvalidInEntry = true;
    }
  }

  public validateMultiplUserFields(): boolean {
    this.accordionOrSubTab?._results?.forEach((item) => {
      // eslint-disable-next-line @typescript-eslint/no-unused-expressions
      item?.nativeElement?.querySelector(`.midastab-invalid`)?.classList?.contains('midastab-invalid')
        ? item?.nativeElement?.querySelector(`.midastab-invalid`)?.classList?.remove('midastab-invalid')
        : '';
    });
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.multipleUserfields?._results?.some((fileds) => {
      if (fileds.theForm?.status === 'INVALID') {
        return true;
      }
    });
  }
  protected getinvalidField(tabDetails): boolean {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return tabDetails?.tabDetails?.some((fields) => {
      if (this.theForm?.controls[fields]?.status === 'INVALID') {
        this.addInvalidTab(tabDetails.tabName, fields);
        this.InvalidFormControlName = fields;
        // eslint-disable-next-line @typescript-eslint/no-unsafe-return
        return true;
      }
    });
  }
  private chkAgencyFilterValidation(): Promise<boolean> {
    return new Promise((resolve) => {
      let hcmSupportChkAgency: HCMFilterAgencyExtendedData = {};
      hcmSupportChkAgency.agencyFilter = {};
      hcmSupportChkAgency.agencyFilter.FilterAgencyLookupByPayer = this.agencyCheckboxPayer;
      hcmSupportChkAgency.agencyFilter.FilterAgencyLookupByRegion = this.agencyCheckboxRegion;
      hcmSupportChkAgency.agencyFilter.FilterAgencyLookupByService = this.agencyCheckboxService;
      hcmSupportChkAgency.agencyFilter.FilterAgencyLookupByType = this.agencyCheckboxType;
      hcmSupportChkAgency.hCMSupport = this.buildData();
      if (
        this.agencyCheckboxPayer ||
        this.agencyCheckboxRegion ||
        this.agencyCheckboxService ||
        this.agencyCheckboxType
      ) {
        this.subSink.sink = this.hcmApiService
          ?.hCMSupportCheckAgency(hcmSupportChkAgency, MidasFunctions.URSE)
          .subscribe((response) => {
            if (!response || response === '') {
              resolve(true);
            } else {
              const modalOptions = Utilities?.getModalOptions<MessageComponent>(
                {
                  title: 'Warning',
                  message: `<div class="p-3" align="left">${response.split('!').join('</br></br>')}</div>`,
                  icon: MessageIcon.warning,
                  responseButtons: [
                    {
                      text: 'Cancel',
                      value: 'Cancel',
                      buttonType: MessageButtonType?.tertiary,
                      action: MessageAction?.close,
                    },
                    { text: 'Ok', value: 'Ok', buttonType: MessageButtonType.primary, action: MessageAction.save },
                  ],
                },
                'message-dialog'
              );

              this.saveWarningRef = this.modalService?.show(MessageComponent, modalOptions);

              this.cancelSubscription = this.modalService?.onHide?.subscribe(() => {
                this.cancelSubscription?.unsubscribe();
                if (this.saveWarningRef?.content?.value === 'Cancel') {
                  resolve(false);
                }
                if (this.saveWarningRef?.content?.value === 'Ok') {
                  resolve(true);
                }
              });
            }
          });
      } else {
        return resolve(true);
      }
    });
  }

  private formatFormControls() {
    const reviwerCtrl = this.theForm.get('SupportComments');
    if (reviwerCtrl?.value) {
      reviwerCtrl.setValue(reviwerCtrl.value.replace('\u0004', ''));
    }
  }
  public getCheckboxSelected(event) {
    switch (event.chkboxName) {
      case 'Type':
        this.agencyCheckboxType = event.chkboxStatus;
        break;
      case 'Service':
        this.agencyCheckboxService = event.chkboxStatus;
        break;
      case 'Region':
        this.agencyCheckboxRegion = event.chkboxStatus;
        break;
      case 'Payer':
        this.agencyCheckboxPayer = event.chkboxStatus;
        break;
    }
  }
  private buildData(): HCMSupport {
    let supportEpi: HCMSupport = {} as HCMSupport;
    this.formatFormControls();
    this.theModel = this.theForm.value;
    if (this.status === 'New') {
      this.theModel.EpisodeExtScreenID = this.userFieldExtraKeys[0];
    } else {
      this.theModel.OID = this.theData.PatientSupportServices[0].OID;
      this.theModel.EpisodeExtScreenID = this.theData.PatientSupportServices[0].EpisodeExtScreenID;
    }
    this.theModel.SupportComments = this.prepCommentForSave(this.theModel.SupportComments || '');
    if (this.theData) {
      supportEpi.EncounterOID = this.theData.EncounterOID;
      supportEpi.LockID = this.theData.LockID;
      supportEpi.LockMessage = this.theData.LockMessage;
      supportEpi.ExtScreenID = this.theData.ExtScreenID;
      supportEpi.EncounterOID = this.theData.EncounterOID;
      supportEpi.Extended = this.theData.Extended;
      supportEpi.HCM = this.theData.HCM;
      supportEpi.InternalEncID = this.theData.InternalEncID;
      supportEpi.LastUpdate = this.theData.LastUpdate;
      supportEpi.PatientOID = this.theData.PatientOID;
      supportEpi.PatientSupportServices = [this.theModel];
      supportEpi.UpdateBy = this.theData.UpdateBy;
      supportEpi.PayerPrincipal = this.theData.PayerPrincipal;
      supportEpi.PayerCertification = this.theData.PayerCertification;
    }
    return supportEpi;
  }
  private async saveData() {
    const supportArr: HCMSupport = this.buildData();
    let postData: HCMSupportHCMExtendedScreen = {
      Data: supportArr,
      SeriesExtendedScreenData: this.seriesUserFields?.userFieldsData(),
      EpisodeExtendedScreenData: this.child?.userFieldsData(),
    };
    this.rulesService.setValidationDisplayStatus(true);
    const userFieldRulesPassed = await this.child?.processOnSaveRules();
    const seriesUserFieldRulesPassed = await this.seriesUserFields?.processOnSaveRules();
    if (userFieldRulesPassed) {
      if (seriesUserFieldRulesPassed ?? !seriesUserFieldRulesPassed) {
        if (this.status === 'New') {
          this.accessLogAdd(AccessLogAction.Create, this.accessLog, this.functionCode, this.theData);
          this.formState = 'Create';
        } else {
          this.accessLogApi(AccessLogAction.Modify);
          this.formState = 'Modify';
        }
        this.episodeOID = this.formIdentifier.episodeOID;
        this.subSink.sink = this.hcmApiService?.setHCMSupport(this.episodeOID, postData).subscribe((res) => {
          /** Generate document button click execution block */
          if (this.documentGenerateSelectied !== null) {
            this.accessLogAdd(AccessLogAction.Modify, this.accessLog, this.functionCode, this.theData);

            if (this.documentGenerateSelectied === 'singleDocument') {
              this.headerComponent?.generateDocumentsComponent.loadSingleDocument();
            } else if (this.documentGenerateSelectied === 'groupDocument') {
              this.headerComponent?.generateDocumentsComponent.loadGroupDocument();
            }
            this.afterSave(res, postData, this.documentGenerateSelectied);
            this.documentGenerateSelectied = null; // reset document generation selection to null
            this.moduleInfo.EpisodeOID = this.episodeOID.toString();
            return;
          }
          /** End */
          this.afterSave(res, postData, this.documentGenerateSelectied);
        });
      }
    }
    this.spinner?.hide();
  }

  /**
   *
   * @param res - Response from setHCMEntry API
   * @param documentGenerateSelectied - Document generation type selected: singleDocument/groupDocument/null
   */
  private afterSave(res, postData, documentGenerateSelectied) {
    if (res?.OID) {
      this.episodeOID = res.SubOID;
      this.updateSeriesUserFields(postData);
      if (this.closeEvent === 'Save' && !documentGenerateSelectied) this.toastService.successToast();
      this.saveClicked = false;
      this.disableFieldsOnCompleteStatus = this.status === 'Completed';
      this.theForm?.markAsPristine();
      this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
      this.saveBtnDisabledStatus = this.status === 'Completed';
      if (this.status === 'Completed') {
        this.edit = false;
        if (this.disableFieldsOnCompleteStatus || this.isInquiryMode) {
          setTimeout(() => {
            this.theForm.disable();
          }, 0);
        }
      }
      if (this.closeEvent === 'SaveClose') {
        this.afterSuccessfulSave(true, !this.saveAndCloseStatus, null, documentGenerateSelectied);
      } else if (this.closeEvent === 'SaveAddEntry') {
        this.afterSuccessfulSave(true, !this.saveAndCloseStatus, null, documentGenerateSelectied);
        this.cleanupPage(this.theData.LockID);
        // this.openModuleForm(this.encounterOID, this.patientOID, 0, '');
        this.navigationPillsService.openReviewInNewPill(
          'URSE',
          this.patientOID,
          this.encounterOID,
          0,
          undefined,
          this.messageRef,
          undefined,
          true
        );
      } else {
        this.saved = true;
        this.loadTheData();
        this.rewriteURL();
      }

      this.submittedInvalid = false;
      this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
      this.theForm?.markAsPristine();
      this.child?.theForm.markAsPristine();

      // }
      this.isFormDirty();
    }
  }
  isFormDirty() {
    const isDirty = this.theForm?.dirty;
    if (!isDirty) {
      this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
    }
  }

  /**Accordion toggle Expand/Collapse Button */
  protected toggleExpandCollapseBtn(accordionName: string): void {
    this.isAccordionExpanded[accordionName] = !this.isAccordionExpanded[accordionName];
  }

  private accessLogApi(action, oid = null) {
    this.accessLog.Action = action;
    this.accessLog.OID = oid;
    this.subSink.sink = this.accesslogService.addAuditLog(this.accessLog).subscribe((response) => {});
  }

  // Method to handle alloy accordion expansion
  public expandAccordion(event: CustomEvent): void {
    if (Array.isArray(this.symplrAccordionState)) {
      if (!this.symplrAccordionState.includes(event?.detail)) {
        this.symplrAccordionState.push(event?.detail);
      }
    } else {
      this.symplrAccordionState = event?.detail;
    }
  }

  // Method to handle accordion collapse
  public collapseAccordion(event: CustomEvent): void {
    this.symplrAccordionState = Array.isArray(this.symplrAccordionState)
      ? this.symplrAccordionState.filter((num) => num !== event?.detail)
      : null;
  }

  toggleCommentSidebar() {
    if (
      (this.documentSidebarEnabled && !this.theForm?.get?.('documentList')?.valid) ||
      (this.sidebarEnabled && !this.theForm?.get('SupportComments')?.valid)
    ) {
      return;
    }
    if (
      !this.sidebarEnabled ||
      (this.sidebarEnabled && this.theForm?.get('SupportComments')?.valid) ||
      this.isInquiryMode ||
      this.disableFieldsOnCompleteStatus
    ) {
      if (this.documentSidebarEnabled) {
        this.sidebarCommentService.setDocumentSidebarStatus(false);
        this.documentSidebarEnabled = false;
      }
      this.sidebarCommentService.setCommentSidebarStatus(!this.sidebarEnabled);
    }
  }

  public registerForSidebarComments() {
    if (this.theForm?.get('SupportComments').value) this.hasOldComments = true;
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
              filterTemplates: DictFilter?.HCMCommentTemplate,
              templateFunction: 'HCMSupport',
              commentsData: this.theForm?.get('SupportComments').value,
              overrideSecure: this.secureOverride,
              id: 'sidebarComment',
              inSidebar: true,
              showNewCommentLabel: true,
              isInquiryMode: this.isInquiryMode,
              hasOldComments: this.hasOldComments,
              encounterOID: this.encounterOID,
              functionCode: this.functionCode,
              patientOID: this.patientOID,
              episodeOID: this.episodeOID?.toString(),
              disableFields: this.disableFieldsOnCompleteStatus,
              edit: this.edit,
            });
          }
        })
      )
      .subscribe();

    this.subSink.sink = this.sidebarCommentService
      ?.getCommentDetails()
      ?.pipe(filter((commentsData: CommentsObj | string) => typeof commentsData === 'string'))
      .subscribe((commentsData: string) => {
        this.theForm?.get('SupportComments')?.patchValue(commentsData);
        this.theForm?.updateValueAndValidity();
      });
  }

  private ErrorAccordionSettings() {
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions, @typescript-eslint/dot-notation
    this.isAccordionExpanded['seriesDetailsAccordion'] ? '' : this.toggleExpandCollapseBtn('seriesDetailsAccordion');
    this.symplrAccordionState = this.subtabInvalidTabID;
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions, @typescript-eslint/dot-notation
    if (!this.theForm?.valid && !this.isAccordionExpanded['detailsAccordion']) {
      this.toggleExpandCollapseBtn('detailsAccordion');
    }
  }
  public MandatorySiteParameter() {
    this.subSink.sink = this.coreService?.getSiteParameter('URDP WEB CONNECTION').subscribe((response) => {
      if (response) {
        this.disableExtFields = false;
      }
    });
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
  private closeOption(action?: routeAction) {
    const modalOptions = Utilities?.getModalOptions<MessageComponent>(
      {
        title: warningMessages.closeModelTitle,
        message: warningMessages.closeModelMessage,
        icon: MessageIcon?.warning,
        responseButtons: [
          {
            text: warningMessages.responseButtonsCancelText,
            value: warningMessages.responseButtonsCancelValue,
            buttonType: MessageButtonType?.tertiary,
            action: MessageAction?.close,
          },
          {
            text: warningMessages.responseButtonsDiscardText,
            value: warningMessages.responseButtonsDiscardValue,
            buttonType: MessageButtonType?.secondary,
            action: MessageAction?.save,
          },
          {
            text: warningMessages.responseButtonsSaveText,
            value: warningMessages.responseButtonsSaveValue,
            buttonType: MessageButtonType?.primary,
            action: MessageAction?.save,
          },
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
          this.formIdentifier.episodeOID =
            action?.currentEpisodeOID ?? Number(this.route?.snapshot?.paramMap?.get('EpisodeOID'));
          this.saveForm();
          this.sidebarCommentService.setCommentSidebarStatus(false);
        } else if (
          this.saveWarningRef?.content?.value === 'Discard' &&
          (this.theForm.dirty || this.seriesUserFields.theForm.dirty)
        ) {
          this.episodeOID = action?.selectedEpisodeOID
            ? Number(action.selectedEpisodeOID)
            : this.navigationPillsService.reviewHistoryEpisodeOID;
          this.formIdentifier.episodeOID = this.episodeOID;
          this.edit = false;
          this.loadForm = true;
          this.sidebarCommentService.setCommentSidebarStatus(false);
          this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
          this.navigateToRoute(true);
          let isDirty = this.openItemsService.getItemProp(this.footerItemIndex, 'isDirty');
          if (isDirty) {
            this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
            this.theForm?.markAsPristine();
          }
        } else {
          this.sidebarCommentService.setCommentSidebarStatus(false);
          this.episodeOID = action?.selectedEpisodeOID
            ? Number(action.selectedEpisodeOID)
            : this.navigationPillsService.reviewHistoryEpisodeOID;
          this.formIdentifier.episodeOID = this.episodeOID;
          this.loadTheData();
          this.rewriteURL();
        }
      } else {
        this.spinner?.hide();
        this.closeEvent = null;
      }
    });
  }

  public deleteSupportServiceEntry() {
    let delMsg = ' Are you sure you want to delete this episode?';
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Delete entry',
        message: delMsg,
        icon: MessageIcon?.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          {
            text: 'Delete',
            value: 'Delete',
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
        if (this.messageRef?.content?.value === 'Delete') {
          this.deleteEntry();
        }
        finishedSubscriber.unsubscribe();
      }
    });
  }

  private deleteEntry() {
    let hcmSupport = this.buildData();
    hcmSupport.PatientSupportServices = null;
    let postData: HCMSupportHCMExtendedScreen = {
      Data: hcmSupport,
      SeriesExtendedScreenData: this.child?.userFieldsData(),
    };
    this.subSink.sink = this.hcmApiService?.setHCMSupport(this.episodeOID, postData).subscribe((res) => {
      if (res?.OID) {
        this.updateSeriesUserFields(postData);
        this.theForm?.markAsPristine();
        this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
        this.afterSuccessfulSave(false, false, true);
      }
    });
  }

  /** attachFiles */
  public AttachFiles() {
    const f = new Filefunctions();
    f.AttachFile(
      this.theForm,
      this.attachModalRef,
      this.isInquiryMode,
      'Support Services',
      this.modalService,
      [],
      this.disableFieldsOnCompleteStatus
    );
  }

  /** countFiles */
  public CountFiles() {
    const f = new Filefunctions();
    return this.theForm ? f.CountFiles(this.theForm) : 0;
  }

  loadEpisode(event: routeAction) {
    if (this.theForm.valid && this.seriesUserFields?.theForm?.valid && this.episodeUserFieldsTab?.theForm.valid) {
      this.clearValidation();
    }
    if (event?.action === 'Close') {
      this.closeOption(event);
    } else if (event?.action === 'EpisodeChanged') {
      this.episodeOID = Number(event?.selectedEpisodeOID);
      this.formIdentifier.episodeOID = this.episodeOID;
      this.navigateToRoute(false, event);
    } else if (event?.action === 'EpisodeExist') {
      this.router.navigate([event?.pill]);
    }
    this.valueChangeSub?.unsubscribe();
    this.sidebarCommentService?.setCommentSidebarStatus(false);
  }
  navigateToRoute(closeEventTriggered = false, event?) {
    if (!this.theForm?.valid || this.validateMultiplUserFields()) {
      this.clearValidation();
    }
    if (
      (this.theForm?.dirty ||
        this.seriesUserFields?.theForm?.dirty ||
        this.episodeUserFieldsTab?.theForm?.dirty ||
        this.theForm.invalid ||
        this.seriesUserFields?.theForm?.invalid ||
        this.episodeUserFieldsTab?.theForm.invalid) &&
      this.episodeOID !== 0 &&
      !closeEventTriggered
    ) {
      this.closeOption(event);
    } else {
      this.edit = false;
      this.unlockReviewHistory();
      this.retriggerUF = true;
    }
  }
  unlockReviewHistory() {
    if (this.theData?.LockID !== 0) {
      this.apiCoreService.unlockFunction({ LockID: this.episodeLockID }).subscribe(() => {
        this.reLoadData();
      });
    } else {
      this.reLoadData();
    }
  }
  reLoadData() {
    // below 2 lines temporary fix for concurrent review entry scroll issue
    const scrollContainer = document.getElementsByClassName('scrollbar')
      ? document.getElementsByClassName('scrollbar')[0]
      : null;
    scrollContainer.setAttribute('style', 'overflow-y:none;');
    this.userFieldExtraKeys = [];
    this.resetSubSink.unsubscribe();
    this.episodeOID = this.navigationPillsService.reviewHistoryEpisodeOID;
    this.selectedTab = TabNames.General;
    this.setActiveTab();
    this.loadTheData();
    this.rewriteURL();
  }
  private clearValidation() {
    this.invalidTabAndFields?.clear();
    this.accordionOrSubTab?._results?.forEach((item) => {
      const accoInvalidTab: HTMLElement = item?.nativeElement?.querySelector(`.midastab-invalid`);
      // eslint-disable-next-line @typescript-eslint/no-unused-expressions
      accoInvalidTab?.classList?.contains('midastab-invalid')
        ? accoInvalidTab?.classList?.remove('midastab-invalid')
        : '';
    });
  }

  /***
   * This method is used to update series userfield data of encounter
   * @data : current episode userfield data
   */
  private updateSeriesUserFields(data) {
    const isSameEncounter = this.openItemsService.isSameEncounter(
      this.functionCode,
      this.patientOID,
      this.encounterOID
    );
    if (isSameEncounter?.componentKey) {
      const pillIndex = this.openItemsService.getItemIndexByProp('componentKey', isSameEncounter.componentKey);
      if (pillIndex) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        let parsedData: any = this.sessionStorage.getItemAsValue('OpenItems|' + String(pillIndex));
        if (parsedData) {
          parsedData.seriesExtScreenData = data.SeriesExtendedScreenData;
          this.sessionStorage.setItem('OpenItems|' + String(pillIndex), JSON.parse(JSON.stringify(parsedData)));
        }
      }
    }
  }

  // Generate Document Method
  public checkFormValidity(event: string) {
    this.documentGenerateSelectied = event;
    // If fields are disabled and form is in "complete" status
    if (this.disableFieldsOnCompleteStatus) {
      // Execute document generation logic
      if (this.documentGenerateSelectied) {
        const generator = this.headerComponent?.generateDocumentsComponent;

        if (this.documentGenerateSelectied === 'singleDocument') {
          generator?.loadSingleDocument();
        } else if (this.documentGenerateSelectied === 'groupDocument') {
          generator?.loadGroupDocument();
        }

        // Reset and update UI state
        this.documentGenerateSelectied = null;
        this.cd.detectChanges();

        this.theForm?.markAsPristine();
        this.child?.theForm?.markAsPristine();

        return;
      }
    } else {
      // Normal save logic
      this.saveForm();
    }
  }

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
    if (
      (this.sidebarEnabled && !this.theForm?.get('SupportComments')?.valid) ||
      (this.documentSidebarEnabled && !this.theForm?.get('documentList')?.valid)
    )
      return;

    this.sidebarCommentService.setCommentSidebarStatus(false);
    this.sidebarEnabled = false;
    this.sidebarCommentService.setDocumentSidebarStatus(!this.documentSidebarEnabled);
  }

  public registerForSidebarDocument() {
    this.subSink.sink = this.sidebarCommentService
      .getDocumentSidebarStatus()
      .pipe(
        tap((status: boolean) => {
          this.documentSidebarEnabled = status;
          if (this.documentSidebarEnabled) {
            this.sidebarCommentService.setDocumentDetails({
              documentList: this.theForm.get('documentList'),
              patientOID: this.patientOID,
              encounterOID: this.encounterOID,
              formOID: null,
              episodeOID: this.episodeOID,
              documentLength: this.documentLength,
              functionCode: this.functionCodeDocumentList,
              isInquiryMode: this.isInquiryMode || this.saveBtnDisabledStatus,
              id: 'sidebarDocument',
            });
          }
        })
      )
      .subscribe();
  }
  public countOfList(valueOfData?) {
    this.subSink.sink = this.documentService?.documentCount(valueOfData || this.valueData).subscribe((res) => {
      this.documentLength = res;
      this.coreService.countOfDocument?.set(false);
      setTimeout(() => {
        if (this.isDoclistOpen) {
          this.sidebarCommentService?.setDocumentSidebarStatus(true);
        }
      });
    });
  }

  public storageListener = (event: StorageEvent) => {
    if (event.key === 'doc-updated') {
      this.countOfList();
      this.coreService.listOfDocument.set(true);
    }
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private extractFiles(files: any[]): any[] {
    return files
      .map((file) => {
        const fileOID = file?.File?.File?.OID || file?.File?.OID || file?.OID;
        if (fileOID > 0) {
          return {
            File: {
              Name: file?.File?.File?.Name || file?.File?.Name || file?.Name,
              OID: fileOID,
            },
          };
        }
        return null;
      })
      .filter(Boolean); // Removes null values
  }

  private processSessionStorageData() {
    const savedData = sessionStorage.getItem(this.storageKey);
    if (savedData) {
      const documentData = JSON.parse(savedData);
      if (typeof documentData === 'object' && documentData !== null) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Object.entries(documentData)
          .filter(([docOID]) => docOID !== 'expandedDocumentOID')
          .forEach(([docOID, data]: [string, any]) => {
            const currentFiles = data.Files && Array.isArray(data.Files) ? this.extractFiles(data.Files) : [];
            const item = {
              DocumentOID: docOID,
              Comment: data.DocumentComment ?? '',
              OID: docOID,
              Files: currentFiles,
            } as unknown as ReporTrackDocumentListItem;
            this.subSink.sink = this.coreService.documentCMDocListSet(item).subscribe();
          });
      }
    }
  }

  private documentListSave() {
    const documentListArray = this.theForm.get('documentList') as UntypedFormArray;
    if (documentListArray?.length > 0) {
      const documentData: ReporTrackDocumentListItem[] = documentListArray.controls
        .map((control) => {
          const documentOID = Number(control.get('DocumentOID')?.value) || 0;
          const comment = control.get('DocumentComment')?.value?.trim() || null;
          const filesArray = control.get('Files') as UntypedFormArray;
          const currentFiles =
            filesArray?.controls.length > 0
              ? this.extractFiles(filesArray.controls.map((ctrl) => ctrl.value.File as unknown))
              : [];
          return {
            DocumentOID: documentOID,
            Comment: comment,
            OID: documentOID,
            Files: currentFiles,
          };
        })
        .filter((item, index) => {
          if (!item) return false;
          const control = documentListArray.at(index);
          const commentControl = control.get('DocumentComment');
          const fileControl = control.get('Files');
          return (commentControl?.dirty || fileControl?.touched) ?? false;
        });

      if (documentData.length > 0) {
        documentData.forEach((item) => {
          this.subSink.sink = this.coreService.documentCMDocListSet(item).subscribe();
        });
      }
    }
  }

  documentListForm(data: ReporTrackDocumentListItem, index: number): UntypedFormGroup {
    return this.fb.group({
      FieldID: [index || ''],
      DocumentOID: [data?.DocumentOID || 0],
      DocumentName: this.fb.control(data.Document?.Name || ''),
      DocumentComment: [data?.Comment || '', [this.customValidators.noInvalidCacheCharacters()]],
      SentDate: this.fb.control(data.SentDate),
      SentBy: this.fb.control(data.SentBy),
      Index: this.fb.control(index),
      Document: this.fb.control(data.Document),
    });
  }
}

export class AppRouteReuseStrategy extends BaseRouteReuseStrategy {
  public shouldReuseRoute(future: ActivatedRouteSnapshot, curr: ActivatedRouteSnapshot): boolean {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return future.routeConfig === curr.routeConfig || future.data.reuseComponent;
  }
}
