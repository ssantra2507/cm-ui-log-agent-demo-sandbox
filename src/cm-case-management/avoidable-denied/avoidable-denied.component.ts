/* eslint-disable @typescript-eslint/no-unused-vars */
import {
  AfterViewInit,
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectorRef,
  Component,
  effect,
  EffectRef,
  OnDestroy,
  OnInit,
  ViewChild,
  ViewEncapsulation,
} from '@angular/core';
import { ModuleInfo } from 'src/cm-model/documen-generate';
import { GenerateDocumentsComponent } from 'src/cm-app/app/ui/generate-documents/generate-documents.component';
import { FormArray, FormBuilder, FormGroup, UntypedFormArray, UntypedFormGroup, Validators } from '@angular/forms';
import _cloneDeep from 'lodash/cloneDeep';
import { Router, ActivatedRoute } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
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
  EncounterPayer,
  EncounterPayerExtendedScreenTuple,
  HCMAvoidDeniedDays,
  HCMAvoidDeniedDaysExtendedScreenTuple,
  HCMService,
  UserFormForm,
  MidasFunctions,
  ReporTrackDocumentListItem,
  ReporTrackDocumentListQuery,
} from 'projects/cm-midas-api';
import { DocumentService } from 'src/cm-services/core/document.service';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { delay, filter, map, of, take, tap } from 'rxjs';
import { CommentsObj } from 'src/cm-model/sidebarComments';
import { CommonModule, UpperCasePipe } from '@angular/common';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import {
  MessageComponent,
  MessageIcon,
  MessageButtonType,
  MessageAction,
} from 'src/cm-core/modal/message/message.component';
import { Location } from '@angular/common';
import { constantRDE, warningMessages } from 'src/cm-core/classes/constant';
import {
  HCMAvoidableDeniedStorageEntity,
  HCMAvoidableDeniedTabs,
  HCMAvoidableEntryGridTabs,
} from 'src/cm-model/case-management';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { SelectFirstInvalidDirective } from 'src/cm-core/directives/select-first-invalid.directive';
import { getAvoidableTabReferences } from 'src/cm-model/hcm-model';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { CmCaseManagementService } from '../cm-case-management.service';
import { customGridStateManagement } from '../cm-case-management';
import { FooterComponent } from './footer/footer.component';
import { HeaderComponent } from './header/header.component';
import { AppealTabComponent } from './appeal-tab/appeal-tab.component';
import { NotesTabComponent } from './notes-tab/notes-tab.component';
import { ShippingTabComponent } from './shipping-tab/shipping-tab.component';
import { PayerAttributionsTabComponent } from './payer-attributions-tab/payer-attributions-tab.component';
import { EntriesComponent } from './entries/entries.component';
import { CausesComponent } from './causes/causes.component';

@Component({
  selector: 'cm-app-avoidable-denied',
  standalone: true,
  imports: [
    CommonModule,
    NgxSpinnerModule,
    CmCoreModule,
    FooterComponent,
    HeaderComponent,
    UpperCasePipe,
    AppealTabComponent,
    NotesTabComponent,
    ShippingTabComponent,
    PayerAttributionsTabComponent,
    EntriesComponent,
    SelectFirstInvalidDirective,
    CausesComponent,
    GenerateDocumentsComponent,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './avoidable-denied.component.html',
  styleUrl: './avoidable-denied.component.scss',
})
export class AvoidableDeniedComponent
  extends ModuleComponent<HCMAvoidDeniedDays, HCMAvoidableDeniedStorageEntity>
  implements OnInit, OnDestroy, AfterViewInit
{
  @ViewChild(HeaderComponent) headerComponent!: HeaderComponent;
  @ViewChild(GenerateDocumentsComponent) generateDocumentsComponent!: GenerateDocumentsComponent;
  documentGenerateSelected: string = null;
  moduleInfo: ModuleInfo;
  public valueData: ReporTrackDocumentListQuery;
  public functionCodeDocumentList: MidasFunctions;
  public documentLength: number = 0;
  public theDocumentData: ReporTrackDocumentListItem[] = [];
  public documentSidebarEnabled: boolean = false;
  public countEffect: EffectRef;
  /** Container for the episode user fields form */
  public extScreenData: UserFormForm = {};

  public isAccordionExpanded = {
    Entries: true,
    CommonFields: true,
    UserFieldsAccordion: false,
  };

  public isTabDevice: boolean;
  public sidebarEnabled: boolean = false;
  public saveClicked: boolean = false;
  public symplrAccordionState: number[] = [];
  public lockId?: number;
  public saveBtnDisabledStatus: boolean;
  public saveAndCloseStatus: boolean = false;
  public selectedRowIndex: number = 0;
  public selectedTabIndex: number = 1;
  public selectedRow;
  lastCommentStatus: boolean = false;
  public asterisksMessage = constantRDE?.asterisksMessage;
  totalAvoidableDeniableDaysCount: number = 0;
  public isNotEmptyForm: boolean = false;
  public expandRow: boolean = false;
  public popupmodel;
  public hasOldComments: boolean = false;
  public payersDataCount: number = 0;
  private refCustomGridState: customGridStateManagement;
  public focusInvalidField: boolean = false;
  public focusInvalidInEntry: boolean = false;
  public isEntryInValidFlag: boolean = false;

  public avoiddeniedaccesslogID: number;
  saveOnly: number;
  lastDocumentStatus: boolean;
  isInvalidDocSidebar: boolean;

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
    private sidebarCommentService: SidebarCommentsService,
    private hcmApiService: HCMService,
    private dictionaryService: DictionaryService,
    private worklistService: WorklistService,
    private location: Location,
    public cmcasemanagement: CmCaseManagementService,
    protected toastService: ToastNotificationService,
    public documentService: DocumentService,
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
      CMFunctionsTree.AvoidableDeniedDays,
      helpService,
      toastService
    );
    this.countEffect = effect(() => {
      const triggerCount = this.coreService.countOfDocument();
      if (triggerCount) {
        this.countOfList(this.valueData);
      }
    });
    this.formName = 'Avoidable Denied Days';
    this.isTabDevice = isIOSDevice();
  }

  public async ngOnInit() {
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    await this.beforeOnInit();
    this.getSecureComments();
    this.rulesService.setValidationDisplayStatus(this.submittedInvalid);
    this.rulesService.setclikedsaveformStatus(false);
    this.moduleInfo = {
      functionCode: this.route?.snapshot?.paramMap?.get('FunctionCode'),
      EncounterOID: String(this.encounterOID),
      EpisodeOID: this.route?.snapshot?.paramMap?.get('EpisodeOID'),
      UserOID: Number(this.route?.snapshot?.paramMap.get('UserOID')),
      PageSize: 5,
      PatientOID: this.route?.snapshot?.paramMap?.get('PatientOID'),
    };
    this.addNewEntry();
    this.functionCodeDocumentList = this.functionCode;
    if (this.functionCode.endsWith('I')) {
      this.functionCodeDocumentList = this.authenticationService.cmFunctions.getEditFromView(
        this.functionCode
      ) as MidasFunctions;
    }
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
    window.addEventListener('storage', this.storageListener);
  }

  ngAfterViewInit() {
    // eslint-disable-next-line @typescript-eslint/require-await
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
    this.refCustomGridState = this.cmcasemanagement.customGridState;

    super.ngOnDestroy();
    this.cmcasemanagement.customGridState = {
      DepartmentAttribution: this.cmcasemanagement.expandStatus,
      NonAttributedCauses: this.cmcasemanagement.expandStatus,
      PhysicianAttribution: this.cmcasemanagement.expandStatus,
      Appeals: this.cmcasemanagement.expandStatus,
      ShippingInformation: this.cmcasemanagement.expandStatus,
      Entry: this.cmcasemanagement.expandStatus,
      Causes: this.cmcasemanagement.expandStatus,
    };
  }

  documentListToast(): void {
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
      !this.documentSidebarEnabled ||
      (this.documentSidebarEnabled && this.theForm?.get('documentList')?.valid) ||
      this.isInquiryMode
    ) {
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
      this.countOfList();
      this.coreService.listOfDocument.set(true);
    }
  };

  /* Form Model */
  protected getReactiveForm(): FormGroup {
    return this.fb.group({
      AvoidableDeniedDays: this.fb.array([]),
      PatientOID: [''],
      EncounterOID: [''],
      AvoidableDaysComments: ['', this.customValidators.noInvalidCacheCharacters()],
      DRGFinal: [this.emptyDictEntry],
      Tracer: ['', [this.customValidators.noInvalidCacheCharacters(), Validators.maxLength(100)]],
      EncounterDRG: [this.emptyDictEntry],
    });
  }
  private AvoidableDeniedDays(data?, index?) {
    return this.fb.group({
      isNew: [false],
      FieldID: ['' || index],
      AuthorizationNo: ['', this.customValidators.noInvalidCacheCharacters()],
      AvoidableDeniedDays: ['', this.customValidators.noInvalidCacheCharacters()],
      CaseIDNo: ['', this.customValidators.noInvalidCacheCharacters()],
      DateAppealClosed: ['', this.customValidators.dateSyntaxValidator()],
      DateAppealDue: ['', this.customValidators.dateSyntaxValidator()],
      DateOfADDaysBegin: [
        '',
        [
          this.customValidators?.dateSyntaxValidator(),
          this.customValidators?.notAfterOtherDateValidator('DateOfADDaysEnd', 'End date'),
        ],
      ],
      DateOfADDaysEnd: [
        '',
        [
          this.customValidators?.dateSyntaxValidator(),
          this.customValidators?.notBeforeOtherDateValidator('DateOfADDaysBegin', 'Start date'),
        ],
      ],
      DateOfDenial: ['', this.customValidators.dateSyntaxValidator()],
      DaysRecovered: ['', this.customValidators.integer()],
      DetailsNotes: ['', this.customValidators.noInvalidCacheCharacters()],
      DollarsAvoidableDenied: ['', this.customValidators.currency()],
      InsuranceNo: ['', [this.customValidators.noInvalidCacheCharacters()]],
      DollarsRecovered: ['', this.customValidators.currency()],
      EnteredBy: [this.emptyDictEntry],
      Location: [this.emptyDictEntry],
      MinimalNavigatorData: ['', this.customValidators.noInvalidCacheCharacters()],
      PayerADDays: [this.emptyDictEntry],
      TotalDepartmentDays: ['', this.customValidators.integer()],
      TotalPhysicianDays: ['', this.customValidators.integer()],
      TypeOfDaysAD: [this.emptyDictEntry],
      TypeOfDaysRecovered: [this.emptyDictEntry],
      TransferOK: [''],
      TransferWarningMessage: ['', this.customValidators.noInvalidCacheCharacters()],
      AppealHistory: data?.AppealHistory
        ? this.fb.array(data?.AppealHistory.map((AppealH, AppealHId) => this.AppealHistory(AppealH, AppealHId)))
        : this.fb.array([]),
      Appeals: data?.Appeals
        ? this.fb.array(data?.Appeals.map((Appeals, AppealsID) => this.Appeals(Appeals, AppealsID)))
        : this.fb.array([]),
      DepartmentAttribution: this.fb.array([]),
      NonAttributedCauses: this.fb.array([]),
      PhysicianAttribution: this.fb.array([]),
      ShippingInformation: data?.ShippingInformation
        ? this.fb.array(data?.ShippingInformation.map((Shipdata, ShipID) => this.ShippingInformation(Shipdata, ShipID)))
        : this.fb.array([]),
      Files: data?.Files
        ? this.fb.array(data?.Files.map(() => this.createFileControl()))
        : this.fb.array([this.createFileControl()]),
      isExpanded: [false],
      Causes:
        data?.DepartmentAttribution || data?.PhysicianAttribution || data?.NonAttributedCauses
          ? this.createCausesControl(data)
          : this.fb.array([]),
    });
  }

  private createCausesControl(data): FormArray {
    let newFormArray = this.fb.array([]);
    let index = 0;
    if (data.PhysicianAttribution) {
      data.PhysicianAttribution.forEach((physician) => {
        index++;
        const formGroup = this.Causes(physician, index, 'Physician');
        newFormArray.push(formGroup);
      });
    }
    if (data.DepartmentAttribution) {
      data.DepartmentAttribution.forEach((department) => {
        index++;
        const formGroup = this.Causes(department, index, 'Department');
        newFormArray.push(formGroup);
      });
    }

    if (data.NonAttributedCauses) {
      data.NonAttributedCauses.forEach((nonAttributedData) => {
        index++;
        const formGroup = this.Causes(nonAttributedData, index, 'NonAttributed');
        newFormArray.push(formGroup);
      });
    }
    return newFormArray;
  }

  private Causes(data, index?, causeType?) {
    return this.fb.group(
      {
        FieldID: ['' || index],
        causesType: ['' || causeType],
        isNew: ['' || data?.isNew],
        Physician: [{ value: data?.Physician || this.emptyDictEntry, disabled: causeType !== 'Physician' }],
        PhysicianCause: [data?.PhysicianCause || this.emptyDictEntry],
        PhysicianDays: [data?.PhysicianDays || '', this.customValidators.integer()],
        NonAttributedCause: [
          {
            value: data?.NonAttributedCause || data.PhysicianCause || data.DepartmentCause || this.emptyDictEntry,
            disabled: causeType !== 'NonAttributedCause',
          },
        ],
        Department: [{ value: data.Department || this.emptyDictEntry, disabled: causeType !== 'Department' }],
        DepartmentCause: [data.DepartmentCause || this.emptyDictEntry],
        DepartmentDays: [data.DepartmentDays || '', this.customValidators.integer()],
        NonAttributedCauseDays: [data?.NonAttributedCauseDays || '', this.customValidators.integer()],
        Days: [
          data?.PhysicianDays || data?.DepartmentDays || data?.NonAttributedCauseDays || data?.Days || '',
          this.customValidators.integer(),
        ],
      },
      {
        asyncValidators: [
          this.customValidators?.mandatoryAsyncValidator('Physician', ['PhysicianDays']),
          this.customValidators?.mandatoryAsyncValidator('Department', ['DepartmentDays']),
          this.customValidators?.mandatoryAsyncValidator('NonAttributedCause', ['NonAttributedCauseDays']),
        ],
      }
    );
  }

  PhysicianAttribution(causesCtrl) {
    return this.fb.group({
      FieldID: [causesCtrl.get('FieldID')?.value],
      isNew: [causesCtrl.get('isNew')?.value],
      Physician: [causesCtrl.get('Physician')?.value],
      PhysicianCause: [causesCtrl.get('NonAttributedCause')?.value],
      PhysicianDays: [causesCtrl.get('PhysicianDays')?.value],
    });
  }
  private DepartmentAttribution(causesCtrl): FormGroup {
    return this.fb.group({
      FieldID: [causesCtrl.get('FieldID')?.value],
      isNew: [causesCtrl.get('isNew')?.value],
      Department: [causesCtrl.get('Department')?.value],
      DepartmentCause: [causesCtrl.get('NonAttributedCause')?.value],
      DepartmentDays: [causesCtrl.get('DepartmentDays')?.value],
    });
  }
  private NonAttributedCauses(causesCtrl): FormGroup {
    return this.fb.group({
      FieldID: [causesCtrl.get('FieldID')?.value],
      isNew: [causesCtrl.get('isNew')?.value],
      NonAttributedCause: [causesCtrl.get('NonAttributedCause')?.value],
      NonAttributedCauseDays: [causesCtrl.get('NonAttributedCauseDays')?.value],
    });
  }

  private buildCausesModel() {
    const avoidableDeniedDays = this.theForm?.get('AvoidableDeniedDays') as FormArray;
    avoidableDeniedDays.controls?.forEach((avoidCtrl: FormGroup) => {
      if (avoidCtrl.get('Causes')) {
        const causesCtrl = avoidCtrl?.get('Causes') as FormArray;
        (avoidCtrl?.get('PhysicianAttribution') as FormArray)?.clear();
        (avoidCtrl?.get('DepartmentAttribution') as FormArray)?.clear();
        (avoidCtrl?.get('NonAttributedCauses') as FormArray)?.clear();
        causesCtrl.controls.forEach((ctrl) => {
          const formKey =
            ctrl?.get('causesType')?.value === 'Physician'
              ? 'PhysicianAttribution'
              : ctrl?.get('causesType')?.value === 'Department'
              ? 'DepartmentAttribution'
              : 'NonAttributedCauses';
          const formArray = avoidCtrl?.get(formKey) as UntypedFormArray;
          formArray.push(this[formKey](ctrl));
        });
      }
    });
  }

  private filterCausesData() {
    const deleteKey = 'Causes';
    if (this.theData.AvoidableDeniedDays?.length > 0) {
      this.theData?.AvoidableDeniedDays?.forEach((formData) => {
        if (formData[deleteKey]) {
          delete formData[deleteKey];
        }
      });
    }
  }

  private AppealHistory(data?, index?): FormGroup {
    return this.fb.group({
      Comments: [data?.Comments || '', this.customValidators.noInvalidCacheCharacters()],
      DateOfAction: [data?.DateOfAction || '', this.customValidators.dateSyntaxValidator()],
    });
  }
  private Appeals(data?, index?): FormGroup {
    return this.fb.group({
      FieldID: ['' || index],
      isNew: ['' || data?.isNew],
      AppealStatus: [data?.AppealStatus || '', this.customValidators.noInvalidCacheCharacters()],
      DateOfAppeal: [data?.DateOfAppeal || '', this.customValidators.dateSyntaxValidator()],
      AppealEnteredBy: [data?.AppealEnteredBy || this.emptyDictEntry],
      AppealStatusComments: [data?.AppealStatusComments || '', this.customValidators.noInvalidCacheCharacters()],
      AppealCommentsRef: [data?.AppealStatusComments ? Utilities.updateCommentValue(data?.AppealStatusComments) : ''],
    });
  }

  private createFileControl(data?): FormGroup {
    return this.fb.group({
      File: this.fb.group({
        OID: [data?.File.OID || ''],
        Code: [data?.File.Code || '', this.customValidators.noInvalidCacheCharacters()],
        Name: [data?.File.Name || '', this.customValidators.noInvalidCacheCharacters()],
      }),
    });
  }
  private ShippingInformation(data?, index?) {
    return this.fb.group({
      FieldID: ['' || index],
      isNew: ['' || data?.isNew],
      Carrier: [data?.Carrier || this.emptyDictEntry],
      DateShipmentSent: [data?.DateShipmentSent || '', [this.customValidators?.dateSyntaxValidator()]],
      DateShipmentReceived: [data?.DateShipmentReceived || '', [this.customValidators?.dateSyntaxValidator()]],
      ShippedBy: [data?.ShippedBy || this.emptyDictEntry],
      ShippedTo: [data?.ShippedTo || '', this.customValidators.noInvalidCacheCharacters()],
      ShippingComments: [data?.ShippingComments || '', this.customValidators.noInvalidCacheCharacters()],
      TrackingNumber: [data?.TrackingNumber || '', this.customValidators.noInvalidCacheCharacters()],
    });
  }
  protected cleanUpForm(): void {
    this.clearEmpty(this.theData.AvoidableDeniedDays);
  }

  private addNewEntry() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    this.subSink.sink = this.cmcasemanagement.getNewRow().subscribe((value: any) => {
      if (value?.pTableId === 'AvoidableDeniedDays') {
        this.addNewAvoidableDeniableEntries();
      } else {
        let data = { isNew: true };
        let form = this.getAvoidableDeniedDaysByIndex(this.selectedRowIndex).get([value?.pTableId]) as UntypedFormArray;
        const method = value?.pTableId;
        form.push(this[method](data, value?.length));
      }
    });
  }
  private duplicateEntry(index) {
    let form = this.getAvoidableDeniedDaysByIndex(index);
    let newData = Object.assign({}, form?.value);
    const FieldID = this.getFieldID();
    const nextIndex = this.selectedRowIndex + 1;
    this.avoidableDeniedDays?.insert(nextIndex, this.AvoidableDeniedDays(form?.value));
    this.getAvoidableDeniedDaysByIndex(nextIndex).patchValue(newData);
    this.avoidableDeniedDays?.controls[nextIndex]?.get('FieldID')?.setValue(FieldID);
    this.cmcasemanagement?.setEntryRow(nextIndex);
  }

  private getFieldID() {
    let newIndex = -1;
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    let latestIndex = this.avoidableDeniedDays?.value?.map((obj) => obj?.FieldID);
    newIndex = Math.max(...latestIndex);
    return newIndex + 1;
  }
  protected getTabReferences(): { ByField; ByTab? } {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return getAvoidableTabReferences();
  }

  public getDataToStore(): string | HCMAvoidableDeniedStorageEntity {
    this.buildDataForStore();
    const existingData = JSON.parse(sessionStorage.getItem(this.storageKey) || '{}');
    return {
      theData: this.theData,
      patient: this.patient,
      extScreenData: this.extScreenData,
      commentSidebarState: this.lastCommentStatus,
      accordionState: {
        userFieldsAccordion: this.isAccordionExpanded?.UserFieldsAccordion,
        Entries: this.isAccordionExpanded?.Entries,
        CommonFields: this.isAccordionExpanded?.CommonFields,
        symplrAccordionState: this.symplrAccordionState,
      },
      customGridState: this.refCustomGridState,
      selectedRowIndex: this.selectedRowIndex,
      selectedTabIndex: this.selectedTabIndex,
      payersDataCount: this.payersDataCount,
      isNotEmptyForm: this.isNotEmptyForm,
      isInvalidDocSidebar: existingData.invalidPage ? true : false,
      documentLength: this.documentLength,
      documentSidebarState: this.lastDocumentStatus,
    };
  }
  private buildDataForStore() {
    if (this.child) {
      this.extScreenData = this.child.userFieldsData();
    }
    if (!this.theForm.value.hasOwnProperty('AvoidableDeniedDays')) {
      delete this.theData.AvoidableDeniedDays;
    }
    this.buildCausesModel();
    const formValue = this.theForm.value;
    this.theData = { ...this.theData, ...formValue };
    this.cleanUpForm();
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

    this.subSink.sink = this.coreService?.getSecureComment('HCMAVOIDDENIEDDAYS.AVOIDABLEDAYSCOMMENTS').subscribe({
      next: (response) => {
        this.secureComments = response?.Secured;
      },
      error: (err) => console.log(err),
    });
  }

  protected assignDataFromStorage(storedData: HCMAvoidableDeniedStorageEntity) {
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
      this.isAccordionExpanded.Entries = storedData?.accordionState.Entries;
      this.isAccordionExpanded.CommonFields = storedData?.accordionState.CommonFields;
      this.symplrAccordionState = storedData?.accordionState?.symplrAccordionState;
      this.cmcasemanagement.customGridState = storedData?.customGridState;
    }
    this.addAdditionalControls();
    this.selectedRowIndex = storedData?.selectedRowIndex ?? 0;
    this.selectedRow = this.getAvoidableDeniedDaysByIndex(this.selectedRowIndex);
    this.selectedTabIndex = storedData?.selectedTabIndex;
    this.payersDataCount = storedData?.payersDataCount;
    this.documentSidebarEnabled = storedData?.documentSidebarState ?? true;
    this.isInvalidDocSidebar = storedData.isInvalidDocSidebar;
    if (this.isInvalidDocSidebar || this.documentSidebarEnabled) {
      this.sidebarCommentService.setDocumentSidebarStatus(true);
    }
    // below settimeout block temporary fix for concurrent review entry scroll issue
    setTimeout(() => {
      const scrollContainer = document.getElementsByClassName('scrollbar')[0];
      if (scrollContainer) {
        scrollContainer.setAttribute('style', 'overflow-y:auto;');
      }
    }, 100);
    this.spinner?.hide();
  }

  public loadTheData() {
    this.subSink.sink = this.hcmApiService
      ?.getHCMAvoidDenyDays(this.patientOID, this.encounterOID, this.isInquiryMode)
      .subscribe({
        next: (response: HCMAvoidDeniedDaysExtendedScreenTuple) => {
          /** API return OIDs as 0 for new forms opening 1st time. Thus using existing OIDs*/
          if (this.patientOID && !response?.Data?.PatientOID) response.Data.PatientOID = this.patientOID;
          if (this.encounterOID && !response?.Data?.EncounterOID) response.Data.EncounterOID = this.encounterOID;

          this.theData = response?.Data;
          this.extScreenData = response.ExtScreenData;
          this.moduleInfo = {
            functionCode: this.route?.snapshot?.paramMap?.get('FunctionCode'),
            EncounterOID: String(this.encounterOID),
            EpisodeOID: this.route?.snapshot?.paramMap?.get('EpisodeOID'),
            UserOID: Number(this.route?.snapshot?.paramMap.get('UserOID')),
            PageSize: 5,
            PatientOID: this.route?.snapshot?.paramMap?.get('PatientOID'),
          };
          this.addAdditionalControls();
          this.selectedRow = this.getAvoidableDeniedDaysByIndex(0);
          if (this.theData?.OID && this.theData?.OID !== undefined) {
            this.assignFields(false);
          } else if (this.functionCode.endsWith('I')) {
            this.theForm.patchValue(this.theData);
            this.setInquiryMode(this.theData, this.moduleFunction?.IDView, this.moduleFunction?.IDEdit, this.theForm);
          }
          if (this.theData?.AvoidableDaysComments) this.hasOldComments = true;

          if (this.theData?.EncounterDRG?.OID && this.theData?.EncounterDRG?.Name) {
            this.theForm?.get('EncounterDRG')?.setValue(this.theData.EncounterDRG);
          }
          // below settimeout block temporary fix for concurrent review entry scroll issue
          setTimeout(() => {
            const scrollContainer = document.getElementsByClassName('scrollbar')[0];
            scrollContainer.setAttribute('style', 'overflow-y:auto;');
          }, 500);
        },
      });

    this.subSink.sink = this.hcmApiService
      ?.getHCMAvoidDenyDaysLoadPayers(this.patientOID, this.encounterOID, this.isInquiryMode)
      .subscribe((payersCount) => {
        this.payersDataCount = payersCount;
      });
  }
  public addAdditionalControls() {
    if (this.theData?.AvoidableDeniedDays) {
      this.isNotEmptyForm = true;
      for (let i = 0; i < this.theData?.AvoidableDeniedDays?.length; i++) {
        (this.theForm?.get('AvoidableDeniedDays') as UntypedFormArray).push(
          this.AvoidableDeniedDays(this.theData?.AvoidableDeniedDays[i], i)
        );
      }
    } else {
      this.isNotEmptyForm = false;
      (this.theForm?.get('AvoidableDeniedDays') as UntypedFormArray).push(this.AvoidableDeniedDays());
      this.avoidableDeniedDays?.controls[0]?.get('FieldID')?.setValue(0);
      this.avoidableDeniedDays?.controls[0]?.get('isNew')?.setValue(true);
    }
  }
  get avoidableDeniedDays(): UntypedFormArray {
    return this.theForm.get('AvoidableDeniedDays') as UntypedFormArray;
  }
  private getAvoidableDeniedDaysByIndex(index) {
    return this.avoidableDeniedDays.at(index) as UntypedFormGroup;
  }

  public selectedTabWithInfo(event) {
    this.cmcasemanagement.setIsTabSwitched(event?.detail?.name);
    this.selectedTabIndex = event?.detail.index + 1;
  }

  private showWarningMessage(isDaysWarning?) {
    let modalOptions;
    if (!isDaysWarning) {
      modalOptions = Utilities.getModalOptions<MessageComponent>(
        {
          title: 'Empty row detected',
          message: warningMessages.avoidNoTypeData,
          icon: MessageIcon.warning,
          responseButtons: [
            { text: 'Ok', value: 'Ok', buttonType: MessageButtonType.primary, action: MessageAction.save },
            { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          ],
        },
        'message-dialog'
      );
    } else {
      let daysMessage: string = 'The sum of attributed days does not equal the computed #Days for: <br>';
      isDaysWarning?.forEach((data) => {
        daysMessage = daysMessage + data + '<br>';
      });
      daysMessage = daysMessage + '<br>' + 'Would you like to save these as entered?';
      modalOptions = Utilities.getModalOptions<MessageComponent>(
        {
          title: '',
          message: daysMessage,
          icon: MessageIcon.warning,
          responseButtons: [
            { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
            { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          ],
        },
        'message-dialog'
      );
    }
    const saveWarningRef = this.modalService.show(MessageComponent, modalOptions);
    const saveSub = saveWarningRef.onHide.subscribe(() => {
      saveSub.unsubscribe();
      if (saveWarningRef?.content?.value === 'Ok' || saveWarningRef?.content?.value === 'Yes') {
        this.logUpdates();
        this.saveData();
      }
    });
  }

  getSelectedRows(selectedRowIndex) {
    if (selectedRowIndex === undefined) {
      selectedRowIndex = this.cmcasemanagement?.customGridState?.Entry?.ID;
    }
    this.selectedRowIndex = selectedRowIndex === -1 ? 0 : selectedRowIndex;

    this.cmcasemanagement.customGridState.DepartmentAttribution.Status = false;
    this.cmcasemanagement.customGridState.NonAttributedCauses.Status = false;
    this.cmcasemanagement.customGridState.PhysicianAttribution.Status = false;
    this.cmcasemanagement.customGridState.Appeals.Status = false;
    this.cmcasemanagement.customGridState.ShippingInformation.Status = false;
    this.selectedTabIndex = this.selectedRowIndex === -1 ? 1 : this.selectedTabIndex;
    this.selectedRow = this.getAvoidableDeniedDaysByIndex(this.selectedRowIndex);
  }

  checkTotalCausesDayValidation(): string[] {
    const warningArray: string[] = [];
    this.theData?.AvoidableDeniedDays?.forEach((avoidDeniedData) => {
      if (avoidDeniedData?.AvoidableDeniedDays.toString() !== avoidDeniedData?.TotalPhysicianDays.toString()) {
        warningArray.push(avoidDeniedData?.TypeOfDaysAD?.Name + '-' + avoidDeniedData?.DateOfADDaysBegin);
      }
    });
    return warningArray;
  }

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
        Object.entries(documentData).forEach(([docOID, data]: [string, any]) => {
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

  /** Save Form: Changes Status value to differentiate b/w Save&close and save&continue
   * @param saveAndClose - true or false
   */
  public async saveForm(saveAndClose: boolean = false) {
    this.saveAndCloseStatus = saveAndClose;
    this.saveClicked = true;
    this.closeEvent = 'Save';
    this.isNewValueUpdate();
    if (this.invalidTabAndFields?.clear) {
      this.invalidTabAndFields.clear();
    }
    this.beforeSave();
    if (!this.theForm.value?.AvoidableDeniedDays) {
      delete this.theData.AvoidableDeniedDays;
    }

    this.buildCausesModel();

    await this.waitForAsyncValidation();
    this.updateModelFromForm();
    this.saveCommentData();
    this.rulesService.setValidationDisplayStatus(true);
    if (this.child) {
      this.updateFormValidity(this.child.theForm);
    }

    this.rulesService.setclikedsaveformStatus(true);
    this.saveClicked = true;
    // Trigger form validation, including async validators
    this.theForm.markAllAsTouched();
    const userFieldRulesPassed = await this.child?.processOnSaveRules();
    // Check form validity and proceed to save if valid
    if (
      this.theForm.valid &&
      (!this.child || (this.child?.theForm?.valid && userFieldRulesPassed)) &&
      !this.isLoading
    ) {
      // Save document list data directly
      this.processSessionStorageData();
      this.documentListSave();
      this.isEntryInValidFlag = false;
      if (!this.theData?.PatientOID && this.patientOID) {
        this.theData.PatientOID = this.patientOID;
      }
      if (!this.theData?.EncounterOID && this.encounterOID) {
        this.theData.EncounterOID = this.encounterOID;
      }

      let daysWarnings = this.checkTotalCausesDayValidation();
      if (this.theData?.AvoidableDeniedDays)
        this.theData.AvoidableDeniedDays = this.clearEmptyArrays(this.theData.AvoidableDeniedDays, [
          'isNew',
          'isExpanded',
          'FieldID',
          'TotalDepartmentDays',
          'TotalPhysicianDays',
        ]);
      if (!this.theData?.AvoidableDeniedDays?.length) {
        delete this.theData.AvoidableDeniedDays;
        this.showWarningMessage();
      } else {
        if (daysWarnings.length > 0) {
          this.showWarningMessage(daysWarnings);
        } else {
          this.logUpdates();
          this.filterCausesData();
          this.saveData(saveAndClose);
        }
      }
    } else {
      this.documentGenerateSelected = null;
      this.processInvalidSave(HCMAvoidableEntryGridTabs, false, this.getCurrentAvoidableForm, true);
      const { AvoidableDeniedDays, ...otherFields } = this.theForm.controls;
      this.processInvalidSave(HCMAvoidableDeniedTabs, true, otherFields);
      this.isEntryInValidFlag = this.isEntryInValid();
      if (this.isEntryInValidFlag) {
        this.isAccordionExpanded.Entries = true;
      } else if (!this.isTabValid('CommonFields')) this.isAccordionExpanded.CommonFields = true;
      else if (
        this.child?.theModel?.invalidGrids?.length ||
        this.child?.theModel?.invalidMultiDictControls?.length ||
        this.child?.theForm?.invalid ||
        this.isTabValid('UserFields')
      ) {
        this.isAccordionExpanded.UserFieldsAccordion = true;
      }
      this.focusInvalidField = true;
    }
    this.spinner?.hide();
  }
  public isNewValueUpdate() {
    this.avoidableDeniedDays?.controls.forEach((formControlValue: FormGroup) => {
      formControlValue.get('isNew')?.setValue(false);
      this.isNewValueChange(formControlValue, 'NonAttributedCauses');
      this.isNewValueChange(formControlValue, 'DepartmentAttribution');
      this.isNewValueChange(formControlValue, 'PhysicianAttribution');
      this.isNewValueChange(formControlValue, 'ShippingInformation');
      this.isNewValueChange(formControlValue, 'Appeals');
    });
  }
  public isNewValueChange(formControlValue, formName) {
    (formControlValue.get(formName) as FormArray).controls.forEach((each) => {
      (each as FormGroup).controls.isNew.setValue(false);
    });
  }
  public waitForAsyncValidation(): Promise<void> {
    return new Promise((resolve) => {
      if (this.theForm.status !== 'PENDING') resolve();
      const statusChangesSub = this.theForm.statusChanges.subscribe((status) => {
        if (status !== 'PENDING') {
          statusChangesSub.unsubscribe();
          resolve();
        }
      });
    });
  }
  public saveCommentData() {
    if (this.theData)
      this.theData.AvoidableDaysComments = this.prepCommentForSave(this.theData?.AvoidableDaysComments) || '';
    this.theData?.AvoidableDeniedDays?.forEach((avoidableDeniedDay) => {
      avoidableDeniedDay.DetailsNotes = this.prepCommentForSave(avoidableDeniedDay?.DetailsNotes) || '';
      avoidableDeniedDay?.Appeals?.forEach((appeal) => {
        appeal.AppealStatusComments = this.prepCommentForSave(appeal?.AppealStatusComments) || '';
      });
      avoidableDeniedDay?.ShippingInformation?.forEach((shippingInformationn) => {
        shippingInformationn.ShippingComments = this.prepCommentForSave(shippingInformationn?.ShippingComments) || '';
      });
    });
  }

  private updateFormIsNewStatus() {
    const avoidableDeniedDays = this.theForm.get('AvoidableDeniedDays') as FormArray;
    if (avoidableDeniedDays.controls?.length) {
      avoidableDeniedDays.controls.forEach((avoidable) => {
        const cuases = avoidable.get('Causes') as FormArray;
        if (cuases.controls.length) {
          cuases.controls.forEach((cause) => {
            cause.get('isNew')?.setValue(false);
          });
        }
      });
    }
  }

  public saveData(saveAndClose?: boolean) {
    this.saveOnly = !saveAndClose ? 1 : null;
    this.processSessionStorageDataDocList();
    this.documentListSaveDocList();
    this.subSink.sink = this.hcmApiService
      ?.setHCMAvoidDenyDays({
        Data: this.theData,
        ExtScreenData: this.extScreenData,
        SaveOnly: this.saveOnly,
      })
      .subscribe(
        (response) => {
          if (response !== -1) {
            this.afterSuccessfulSave(true, !this.saveAndCloseStatus, null, this.documentGenerateSelected);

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
            if (this.documentGenerateSelected !== null) {
              this.accessLogApi(AccessLogAction.Modify, response);
              if (this.documentGenerateSelected === 'singleDocument') {
                this.headerComponent?.generateDocumentsComponent?.loadSingleDocument();
              } else if (this.documentGenerateSelected === 'groupDocument') {
                this.headerComponent?.generateDocumentsComponent?.loadGroupDocument();
              }
              this.documentGenerateSelected = null;
              this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
              this.theForm?.markAsPristine();
              return;
            }
            this.onClosePillRemoveDocDetails(this.storageKey);
          } else {
            this.toastService.ErrorToast();
            this.documentGenerateSelected = null;
          }
        },
        (err) => {
          this.toastService.ErrorToast();
        }
      );
  }

  validateForm(event) {
    this.documentGenerateSelected = event;
    this.saveForm();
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

  toggleCommentSidebar() {
    if (
      (!this.sidebarEnabled ||
        (this.sidebarEnabled && this.theForm?.get('AvoidableDaysComments')?.valid) ||
        this.isInquiryMode) &&
      this.theForm?.get('documentList')?.valid
    ) {
      this.sidebarCommentService.setDocumentSidebarStatus(false);
      this.sidebarCommentService.setCommentSidebarStatus(!this.sidebarEnabled);
    }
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

  public registerForSidebarComments() {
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
              filterTemplates: DictFilter?.AvoidableDeniedDays,
              templateFunction: 'AvoidableDeniedDays',
              commentsData: this.theForm?.get('AvoidableDaysComments')?.value,
              overrideSecure: this.secureOverride,
              id: 'sidebarComment',
              inSidebar: true,
              showNewCommentLabel: true,
              isInquiryMode: this.isInquiryMode,
              hasOldComments: this.hasOldComments || !!this.theForm?.get('AvoidableDaysComments')?.value,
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
        this.theForm?.get('AvoidableDaysComments')?.patchValue(commentsData);
        this.theForm?.updateValueAndValidity();
        this.theForm?.get('AvoidableDaysComments').markAsDirty();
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

  private modelOption(windowMessage, canButton: boolean = false, confirmOK: boolean = false, btnText?, titleText?) {
    let btnConfirmOK;
    if (!btnText) {
      btnConfirmOK = confirmOK ? 'Confirm' : 'OK';
    } else {
      btnConfirmOK = btnText;
    }

    return Utilities?.getModalOptions<MessageComponent>(
      {
        title: titleText,
        message: windowMessage,
        icon: MessageIcon?.warning,
        responseButtons: canButton
          ? [
              { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
              { text: btnConfirmOK, value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save },
            ]
          : [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save }],
      },
      'message-dialog'
    );
  }

  private accessLogApi(action, oid = null) {
    this.accessLog.Action = action;
    this.accessLog.OID = oid;
    this.subSink.sink = this.accesslogService.addAuditLog(this.accessLog).subscribe((response) => {
      this.avoiddeniedaccesslogID = response;
    });
  }

  /** Adds new Avoidable/Denied Days array entry */
  public addNewAvoidableDeniableEntries() {
    if (!this.isAccordionExpanded.Entries) {
      this.toggleExpandCollapseBtn('Entries');
    }
    /**if there are no entries , then expand first index row or else add and expand row with index length*/
    const formArray = this.avoidableDeniedDays;
    let data = { isNew: true };
    const newFormArray =
      this.avoidableDeniedDays.length === 1 && this.isNotEmptyForm === false
        ? ''
        : formArray.push(this.AvoidableDeniedDays());
    this.isNotEmptyForm = true;
    const Formlength = this.avoidableDeniedDays.length - 1;
    const newForm = this.getAvoidableDeniedDaysByIndex(Formlength);
    const FieldID = this.getFieldID();
    newForm.get('FieldID')?.setValue(FieldID);
    newForm.get('isNew')?.setValue(true);
    this.selectedRowIndex = Formlength;
    this.getSelectedRows(Formlength);
    this.isNotEmptyForm = true;
  }
  private deleteEntry(index) {
    const formArray = this.avoidableDeniedDays;
    let selectedIndex = index - 1;
    if (this.avoidableDeniedDays.length === 0) {
      selectedIndex = 0;
      let data = { isNew: true };
      formArray.push(this.AvoidableDeniedDays(data, 0));
      this.isNotEmptyForm = false;
      const newForm = this.getAvoidableDeniedDaysByIndex(0);
      const FieldID = this.getFieldID();
      newForm?.get('FieldID')?.setValue(FieldID);
      newForm?.get('isNew')?.setValue(true);
    }
  }

  /** attachFiles */
  public AttachFiles() {
    const f = new Filefunctions();
    f.AttachFile(this.theForm, this.attachModalRef, this.isInquiryMode, 'Avoidable/Denied Days', this.modalService, []);
  }

  public attemptCollapse() {
    if (this.getCurrentAvoidableForm?.invalid) {
      this.openMessage(
        'Unresolved errors',
        'This entry has invalid data in one or more fields. Please resolve these before duplicating or closing it.',
        MessageIcon.warning,
        [
          {
            text: 'Ok',
            value: 'Ok',
            buttonType: MessageButtonType.primary,
            action: MessageAction.close,
          },
        ]
      ).subscribe(() => {
        if (this.invalidTabAndFields?.clear) {
          this.invalidTabAndFields.clear();
        }
        this.processInvalidSave(HCMAvoidableEntryGridTabs, false, this.getCurrentAvoidableForm, true);
        this.focusInvalidInEntry = true;
      });
    }
  }

  openModalWindow = (title: string, message: string) => {
    this.openMessage(title, message, MessageIcon.warning, [
      { text: 'Ok', value: 'Ok', buttonType: MessageButtonType.secondary, action: MessageAction.close },
    ]).subscribe(() => {
      this.spinner?.hide();
    });
  };

  public get getCurrentAvoidableForm() {
    return (this.theForm.get('AvoidableDeniedDays') as FormArray)?.at(this.selectedRowIndex);
  }

  public isEntryInValid() {
    return (
      !this.isTabValid('EntryGrid') ||
      !this.isTabValid('PayerAttributions') ||
      !this.isTabValid('Shipping') ||
      !this.isTabValid('Appeal') ||
      !this.isTabValid('Notes')
    );
  }

  public logUpdates() {
    if ((this.theData.OID === 0 || this.theData?.OID === undefined) && this.formState === undefined) {
      this.accessLogAdd(AccessLogAction.Create, this.accessLog, this.functionCode, this.theData);
      this.formState = 'Modify';
    } else {
      this.accessLogApi(AccessLogAction.Modify);
    }
  }
}

export class AppRouteReuseStrategy extends BaseRouteReuseStrategy {
  public shouldReuseRoute(future: ActivatedRouteSnapshot, curr: ActivatedRouteSnapshot): boolean {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return future.routeConfig === curr.routeConfig || future.data.reuseComponent;
  }
}
