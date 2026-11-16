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
  viewChild,
  ChangeDetectionStrategy
} from '@angular/core';
import { FormBuilder, FormGroup, UntypedFormArray } from '@angular/forms';
import _cloneDeep from 'lodash/cloneDeep';
import { Router, ActivatedRoute } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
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
  closePillEventData,
} from 'src/cm-services/public-api';
import { ActivatedRouteSnapshot, BaseRouteReuseStrategy } from '@angular/router';
import {
  AccessLogAction,
  DictFilter,
  Dictionary,
  HCMDischPlanning,
  HCMDischPlanningExtendedScreenTuple,
  HCMService,
  MidasFunctions,
  MultipleDictLookupResults,
  UserFormForm,
} from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { delay, filter, map, of, Subscription, take, tap } from 'rxjs';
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
import { HCMDischargePlanningStorageEntity, HCMDischargePlanningTabs } from 'src/cm-model/case-management';
import { DictLookupAndLookupResults, DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { getDischargePlanningTabReferences } from 'src/cm-model/hcm-model';
import { SelectFirstInvalidDirective } from 'src/cm-core/directives/select-first-invalid.directive';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { ModuleInfo } from 'src/cm-model/documen-generate';
import { DocumentListComponent } from 'src/cm-app/app/ui/document-list/document-list.component';
import { GenerateDocumentsComponent } from 'src/cm-app/app/ui/generate-documents/generate-documents.component';
import { dischargeGridStateManagement } from '../cm-case-management';
import { CmCaseManagementService } from '../cm-case-management.service';
import { FooterComponent } from './footer/footer.component';
import { HeaderComponent } from './header/header.component';
import { AssessmentTabComponent } from './assessment-tab/assessment-tab.component';
import { PatientCareTabComponent } from './patient-care-tab/patient-care-tab.component';
import { DischargeInfoTabComponent } from './discharge-info-tab/discharge-info-tab.component';
import { SociodemographicInfoComponent } from './sociodemographic-info/sociodemographic-info.component';
@Component({
  selector: 'cm-app-discharge-planning',
  standalone: true,
  imports: [
    CommonModule,
    NgxSpinnerModule,
    CmCoreModule,
    FooterComponent,
    HeaderComponent,
    UpperCasePipe,
    AssessmentTabComponent,
    PatientCareTabComponent,
    DischargeInfoTabComponent,
    SociodemographicInfoComponent,
    SelectFirstInvalidDirective,
    GenerateDocumentsComponent,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './discharge-planning.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './discharge-planning.component.scss',
})
export class DischargePlanningComponent
  extends ModuleComponent<HCMDischPlanning, HCMDischargePlanningStorageEntity>
  implements OnInit, OnDestroy, AfterViewInit
{
  @ViewChild('sdohComp') private sdohComp: SociodemographicInfoComponent;
  @ViewChild(HeaderComponent) headerComponent!: HeaderComponent;
  /** Container for the episode user fields form */
  public extScreenData: UserFormForm = {};
  public lastCommentStatus: boolean = false;
  private hasOldComments: boolean = false;
  public selectInvalidField = false;
  public isAccordionExpanded = {
    detailsAccordion: true,
    UserFieldsAccordion: false,
  };
  public multiSelectData = {
    CaseWorkers: [],
    ADLLimits: [],
    DME: [],
    DischargeRisks: [],
    AttributionDelays: [],
    DischargeScreens: [],
    RaceEthnicities: [],
  };

  public isTabDevice: boolean;
  public selectedTabIndex: number = 1;
  public customTableSelection: dischargeGridStateManagement = {
    currentAgency: { ID: -1, Status: false },
    patientdependents: { ID: -1, Status: false },
    patientcaretakers: { ID: -1, Status: false },
    SDOHTerms: { ID: -1, Status: false },
    Raceethnicity: { ID: -1, Status: false },
  };
  public sidebarEnabled: boolean = false;
  public saveClicked: boolean = false;
  public isSaveClicked: boolean = false;
  public symplrAccordionState: number[] = [];
  public lockId?: number;
  private saveAndCloseStatus: boolean = false;
  private subscription: Subscription;
  public documentLength: number;
  public documentSidebarEnabled: boolean = false;
  public finalCleanUpForDocList: boolean = false;
  public isInvalidDocSidebar: boolean;
  public sidebarDocEnabled: boolean;
  public countEffect: EffectRef;
  /** Current Agency Grid */
  public agencyDataDict: DictLookupAndLookupResults;
  public agencyTypeDataDict: DictLookupAndLookupResults;

  /** Dependent Care Grid */
  public dependentCareDataDict: DictLookupAndLookupResults;

  /** Patient Care Grid */
  public patientCareDataDict: DictLookupAndLookupResults;
  saveOnly: number;
  public documentGenerateSelected: string = null;
  public moduleInfo: ModuleInfo;
  @ViewChild(GenerateDocumentsComponent) generateDocumentsComponent!: GenerateDocumentsComponent;
  @ViewChild(DocumentListComponent) documentListComponent!: DocumentListComponent;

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
    private hcmApiService: HCMService,
    private dictionaryService: DictionaryService,
    private location: Location,
    private cmCaseManagementService: CmCaseManagementService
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
      CMFunctionsTree.DischargePlanning,
      helpService,
      toastService
    );

    this.formName = 'Discharge Planning';
    this.isTabDevice = isIOSDevice();
    this.countEffect = effect(() => {
      this.commonEffect();
    });
  }

  public async ngOnInit() {
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    await this.beforeOnInit();
    this.rulesService.setValidationDisplayStatus(this.submittedInvalid);
    this.rulesService.setclikedsaveformStatus(false);
    this.addNewEntry();
    this.getSecureComments();
    this.subscription = this.cmCaseManagementService.gridSelection$.subscribe((data) => {
      if (data.gridname && data.event !== undefined) {
        this.customTableSelection[data.gridname] = data.event;
      }
    });
    this.valueData = {
      ProviderOID: 0,
      OrgOID: 0,
      CommitteeOID: 0,
      PatientOID: this.patientOID,
      FunctionCode: MidasFunctions.URDP,
      EncounterOID: this.encounterOID,
    };
    this.setValueData(this.valueData);
    this.countOfList();
    this.storageKey = `docList_${this.patientOID}_${this.encounterOID}_${this.episodeOID}`;
  }

  ngAfterViewInit() {
    this.checkPendingCancel();
    setTimeout(() => {
      if (this.sidebarEnabled) {
        this.sidebarCommentService.setCommentSidebarStatus(true);
      }
      if (this.sidebarDocEnabled) {
        this.sidebarCommentService.setDocumentSidebarStatus(true);
      }
      this.registerForSidebarComments();
      this.registerForSidebarDocument();
      this.generateModuleInfo();
    }, 0);
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
    this.lastCommentStatus = this.sidebarEnabled;
    this.sidebarCommentService.setCommentSidebarStatus(false);
    this.documentSidebarEnabled = this.sidebarDocEnabled;
    this.sidebarCommentService.setDocumentSidebarStatus(false);
    if (this.finalCleanUpForDocList) {
      this.onClosePillRemoveDocDetails(this.storageKey);
    }
    this.countEffect.destroy();
    super.ngOnDestroy();
  }

  /** gets all local dictionaries needed for grids in this form. */
  protected loadLocalDictionaries() {
    this.dictionaryService
      .getDictionaries([
        DictionaryEnum.Agency,
        DictionaryEnum.ServiceType,
        DictionaryEnum.DependentCare,
        DictionaryEnum.PatientCare,
      ])
      .pipe(
        tap((response: MultipleDictLookupResults[]) => {
          const responseLookup = from(response);
          this.agencyDataDict = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.Agency)
            .first() as DictLookupAndLookupResults;
          this.agencyTypeDataDict = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.ServiceType)
            .first() as DictLookupAndLookupResults;
          this.dependentCareDataDict = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.DependentCare)
            .first() as DictLookupAndLookupResults;
          this.patientCareDataDict = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.PatientCare)
            .first() as DictLookupAndLookupResults;
        })
      )
      .subscribe();
  }

  private addNewEntry() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    this.subSink.sink = this.cmCaseManagementService.getNewRow().subscribe((value: any) => {
      let data = { isNew: true };
      const method = value?.pTableId;
      let form = this.theForm.get(method) as UntypedFormArray;
      form.push(this[method](data, value?.length));
    });
  }

  /* Form Model */
  protected getReactiveForm(): FormGroup {
    return this.fb.group({
      ADLLimits: this.fb.array(
        [
          this.fb.group({
            ADLLimits: [this.emptyDictEntry],
          }),
        ],
        [this.customValidators?.noDuplicateValidator('ADLLimits')]
      ),
      AttributionDelays: this.fb.array(
        [
          this.fb.group({
            Delay: [this.emptyDictEntry],
          }),
        ],
        [this.customValidators?.noDuplicateValidator('Delay')]
      ),
      CaseWorkers: this.fb.array(
        [
          this.fb.group({
            CaseWorker: [this.emptyDictEntry],
          }),
        ],
        [this.customValidators?.noDuplicateValidator('CaseWorker')]
      ),
      DischargeRisks: this.fb.array(
        [
          this.fb.group({
            Risk: [this.emptyDictEntry],
          }),
        ],
        [this.customValidators?.noDuplicateValidator('Risk')]
      ),
      DischargeScreens: this.fb.array(
        [
          this.fb.group({
            Screen: [this.emptyDictEntry],
          }),
        ],
        [this.customValidators?.noDuplicateValidator('Screen')]
      ),
      DME: this.fb.array(
        [
          this.fb.group({
            DME: [this.emptyDictEntry],
          }),
        ],
        [this.customValidators?.noDuplicateValidator('DME')]
      ),

      DependentCare: this.fb.array([]),
      PatientCare: this.fb.array([]),
      CurrentAgency: this.fb.array([]),
      documentList: this.fb.array([]),
      PatientOID: [''],
      EncounterOID: [''],
      DateOfHCMDisch: ['', this.customValidators.dateSyntaxValidator()],
      DischargePlanningComments: ['', this.customValidators.noInvalidCacheCharacters()],
      DischargeStatus: [this.emptyDictEntry],
      HCM: [this.emptyDictEntry],
      LivingSetting: [this.emptyDictEntry],
      LivingStatus: [this.emptyDictEntry],
      NonAcuteDays: ['', this.customValidators.integer()],
      PhysicianDischarge: [this.emptyDictEntry],
      Placement: [this.emptyDictEntry],
      SDOHDisabilities: this.fb.array(
        [
          this.fb.group({
            Disability: [this.emptyDictEntry],
          }),
        ],
        [this.customValidators?.noDuplicateValidator('Disability')]
      ),

      SDOHEnglishProficiency: [this.emptyDictEntry],
      SDOHGenderIdentity: [this.emptyDictEntry],
      SDOHGeography: [this.emptyDictEntry],
      SDOHGenderIdentityOther: ['', [this.customValidators.noInvalidCacheCharacters()]],
      SDOHPrimaryLanguage: [this.emptyDictEntry],
      SDOHPrimaryLanguageOther: ['', this.customValidators.noInvalidCacheCharacters()],
      SDOHRaceEthnicityGroups: this.fb.array([]),
      SDOHSex: '',
      SDOHSexOther: ['', [this.customValidators.noInvalidCacheCharacters()]],
      SDOHSexualOrientationOther: ['', [this.customValidators.noInvalidCacheCharacters()]],
      SDOHSexualOrientation: [this.emptyDictEntry],
      SDOHTerms: this.fb.array([]),
    });
  }

  protected cleanUpForm(): void {
    this.clearEmpty(this.theData.DependentCare, true);
    this.clearEmpty(this.theData.PatientCare, true);
    this.clearEmpty(this.theData.CurrentAgency, true);

    this.clearEmpty(this.theData.CaseWorkers);
    this.clearEmpty(this.theData.AttributionDelays);
    this.clearEmpty(this.theData.ADLLimits);
    this.clearEmpty(this.theData.DischargeRisks);
    this.clearEmpty(this.theData.DischargeScreens);
    this.clearEmpty(this.theData.DME);
    this.clearEmpty(this.theData.SDOHRaceEthnicityGroups);
    this.clearEmpty(this.theData.SDOHTerms);
    this.clearClassGroup(this.theData.SDOHTerms);
  }
  clearClassGroup(arrayObj: unknown[]) {
    if (arrayObj) {
      arrayObj.forEach((item) => {
        // eslint-disable-next-line @typescript-eslint/dot-notation
        delete item['SDOHClassName'];
        // eslint-disable-next-line @typescript-eslint/dot-notation
        delete item['SDOHGroupName'];
      });
    }
  }
  protected getTabReferences(): { ByField; ByTab? } {
    return getDischargePlanningTabReferences();
  }

  public getDataToStore(): string | HCMDischargePlanningStorageEntity {
    if (this.child) {
      this.extScreenData = this.child.userFieldsData();
    }
    const formValue = this.theForm.value;
    this.theData = { ...this.theData, ...formValue };
    const existingData = JSON.parse(sessionStorage.getItem(this.storageKey) || '{}');
    return {
      theData: this.theData,
      patient: this.patient,
      extScreenData: this.extScreenData,
      commentSidebarState: this.lastCommentStatus,
      accordionState: {
        userFieldsAccordion: this.isAccordionExpanded?.UserFieldsAccordion,
        detailsAccordion: this.isAccordionExpanded?.detailsAccordion,
      },
      selectedTabIndex: this.selectedTabIndex,
      customGridState: this.customTableSelection,
      isInvalidDocSidebar: existingData.invalidPage ? true : false,
      documentLength: this.documentLength,
      documentSidebarState: this.documentSidebarEnabled,
      sdohDataInfo: this.sdohComp.saveDatatoStore(),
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

    this.subSink.sink = this.coreService?.getSecureComment('HCMDISCHPLANNING.DISCHARGEPLANNINGCOMMENTS').subscribe({
      next: (response) => {
        this.secureComments = response?.Secured;
      },
      error: (err) => console.log(err),
    });
  }

  protected assignDataFromStorage(storedData: HCMDischargePlanningStorageEntity) {
    this.subSink.sink = this.openItemsService?.pillCloseEvent?.subscribe((event: closePillEventData) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm(this.theForm, this.theData, this.accessLog, event.closeDirtyForm);
      }
    });
    if (storedData) {
      this.isSaveClicked = storedData?.submittedInvalid;
      this.theData = storedData.theData;
      this.extScreenData = storedData.extScreenData;
      this.patient = storedData.patient;
      this.sidebarEnabled = storedData?.commentSidebarState ?? false;
      this.isAccordionExpanded.UserFieldsAccordion = storedData?.accordionState?.userFieldsAccordion;
      this.isAccordionExpanded.detailsAccordion = storedData?.accordionState?.detailsAccordion;
      this.symplrAccordionState = storedData?.accordionState?.symplrAccordionState;
      this.selectedTabIndex = storedData?.selectedTabIndex;
      this.isSaveClicked = storedData?.submittedInvalid;
      this.isInvalidDocSidebar = storedData?.isInvalidDocSidebar;
      this.documentLength = storedData?.documentLength;
      this.sidebarDocEnabled = storedData?.documentSidebarState ?? true;
      if (this.isInvalidDocSidebar || this.sidebarDocEnabled) {
        this.toggleDocumentSidebar();
      }
      let localReference;

      localReference = structuredClone(this.theData);
      this.multiSelectData.ADLLimits = localReference?.ADLLimits;
      this.multiSelectData.DischargeRisks = localReference?.DischargeRisks;
      this.multiSelectData.DischargeScreens = localReference?.DischargeScreens;
      this.multiSelectData.CaseWorkers = localReference?.CaseWorkers;
      this.multiSelectData.DME = localReference?.DME;
      this.multiSelectData.AttributionDelays = localReference?.AttributionDelays;
      this.addAdditionalControls('PatientCare');
      this.addAdditionalControls('DependentCare');
      this.addAdditionalControls('CurrentAgency');
      this.addAdditionalControls('SDOHTerms');
      this.addAdditionalControls('SDOHRaceEthnicityGroups');
      this.customTableSelection = storedData?.customGridState;
      setTimeout(() => {
        this.sdohComp?.updateDataFromStore(storedData?.sdohDataInfo);
      });
      this.generateModuleInfo();
    }
    this.spinner?.hide();
  }

  addAdditionalControls(formControl: string) {
    if (this.theData[formControl]) {
      for (let i = 0; i < this.theData[formControl]?.length; i++) {
        (this.theForm?.get(formControl) as UntypedFormArray).push(this[formControl](this.theData[formControl][i], i));
      }
    }
  }

  private PatientCare(data?, index?): FormGroup {
    return this.fb.group({
      FieldID: [index ?? ''],
      isNew: [data?.isNew || ''],
      Frequency: [data?.Frequency || '', this.customValidators.noInvalidCacheCharacters()],
      PatientCare: [this.emptyDictEntry || data?.PatientCare],
    });
  }

  private DependentCare(data?, index?): FormGroup {
    return this.fb.group({
      FieldID: [index ?? ''],
      isNew: [data?.isNew || ''],
      DependentCare: [this.emptyDictEntry || data?.DependentCare],
      DependentCareHours: [data?.DependentCareHours || '', this.customValidators.integer()],
    });
  }

  private CurrentAgency(data?, index?): FormGroup {
    return this.fb.group({
      FieldID: [index ?? ''],
      isNew: [data?.isNew || ''],
      Agency: [this.emptyDictEntry || data?.Agency],
      Type: [this.emptyDictEntry || data?.Type],
    });
  }
  private SDOHRaceEthnicityGroups(data?, index?): FormGroup {
    return this.fb.group({
      FieldID: [index ?? ''],
      isNew: [data?.isNew ?? ''],
      Race: [this.emptyDictEntry || data?.Race],
      RaceEthnicities: data?.RaceEthnicities
        ? this.fb.array(data?.RaceEthnicities.map((raceEthnicities) => this.RaceEthnicities(raceEthnicities, index)))
        : this.fb.array([this.RaceEthnicities()]),
    });
  }
  private RaceEthnicities(data?, id?): FormGroup {
    this.multiSelectData?.RaceEthnicities[id]?.push(data);
    return this.fb.group({
      RaceEthnicity: [
        this.emptyDictEntry || data?.RaceEthnicity,
        [this.customValidators?.noDuplicateValidator('RaceEthnicity')],
      ],
    });
  }
  private SDOHTerms(data?, index?): FormGroup {
    return this.fb.group({
      FieldID: [index ?? ''],
      isNew: [data?.isNew ?? ''],
      SDOHTermDate: [
        data?.SDOHTermDate ?? '',
        [this.customValidators.dateSyntaxValidator(), this.customValidators.noFutureDateValidator()],
      ],
      Term: [this.emptyDictEntry || data?.Term],
      Notes: [data?.Notes ?? '', this.customValidators.noInvalidCacheCharacters()],
      SDOHClassName: [data?.SDOHClassName?.Name ?? ''],
      SDOHGroupName: [data?.SDOHGroupName?.Name ?? ''],
    });
  }

  protected loadTheData() {
    this.subSink.sink = this.hcmApiService
      ?.getHCMDischPlanning(this.encounterOID, this.isInquiryMode)
      .subscribe((response: HCMDischPlanningExtendedScreenTuple) => {
        if (response?.Data?.EncounterOID === 0) {
          response.Data.EncounterOID = this.encounterOID;
        }
        if (response?.Data?.PatientOID === 0) {
          response.Data.PatientOID = this.patientOID;
        }
        this.theData = response?.Data;
        if (this.theData?.DischargePlanningComments) this.hasOldComments = true;
        this.multiSelectData.CaseWorkers = this.theData?.CaseWorkers;
        this.multiSelectData.ADLLimits = this.theData?.ADLLimits;
        this.multiSelectData.DME = this.theData?.DME;
        this.multiSelectData.DischargeRisks = this.theData?.DischargeRisks;
        this.multiSelectData.AttributionDelays = this.theData?.AttributionDelays;
        this.multiSelectData.DischargeScreens = this.theData?.DischargeScreens;
        this.addAdditionalControls('PatientCare');
        this.addAdditionalControls('DependentCare');
        this.addAdditionalControls('CurrentAgency');
        this.addAdditionalControls('SDOHTerms');
        this.addAdditionalControls('SDOHRaceEthnicityGroups');
        this.extScreenData = response.ExtScreenData;

        this.assignFields(false);
      });
  }

  protected onAssignedField(fromStorage?: boolean): void {
    this.theForm.patchValue(this.theData);

    this.setInquiryMode(this.theData, this.moduleFunction?.IDView, this.moduleFunction?.IDEdit, this.theForm);

    if (!fromStorage && this.theData?.OID !== 0 && this.theData?.OID !== undefined) {
      this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, this.theData);
      this.theForm.markAsUntouched();
      this.theForm.markAsPristine();
    }
  }
  /** Save Form: Changes Status value to differentiate b/w Save&close and save&continue
   * @param saveAndClose - true or false
   */
  public async saveForm(saveAndClose: boolean = false) {
    this.saveAndCloseStatus = saveAndClose;
    this.updateModelFromForm();
    this.beforeSave();
    this.rulesService.setValidationDisplayStatus(true);
    this.rulesService.setclikedsaveformStatus(true);
    this.isSaveClicked = true;
    this.saveClicked = true;
    this.spinner?.hide();
    // Check for DocumentComment validation errors using document-list component
    const documentValidation = this.documentListComponent?.validateDocumentComments() || {
      hasError: false,
      firstErrorIndex: -1,
    };
    const hasDocumentCommentError = documentValidation.hasError;
    if (this.child) {
      this.updateFormValidity(this.child.theForm);
    }
    this.theForm.markAllAsTouched();
    const userFieldRulesPassed = await this.child?.processOnSaveRules();
    if (
      this.theForm.valid &&
      (!this.child || (this.child?.theForm?.valid && userFieldRulesPassed)) &&
      !this.isLoading &&
      !hasDocumentCommentError
    ) {
      // Save document list data directly
      this.sharedProcessSessionStorageData();
      this.sharedDocumentListSave();
      this.formatCommentsFormControls();
      this.theData.DischargePlanningComments = this.theForm.get('DischargePlanningComments')?.value;
      this.saveData(saveAndClose);
    } else {
      if (
        this.child?.theModel?.invalidGrids?.length ||
        this.child?.theModel?.invalidMultiDictControls?.length ||
        this.child?.theForm?.invalid
      ) {
        this.isAccordionExpanded.UserFieldsAccordion = true;
      }

      if (this.theForm.get('DischargePlanningComments')?.invalid) {
        this.addInvalidTab('Comments');
      }
      if (this.theForm?.invalid) {
        this.isAccordionExpanded.detailsAccordion = true;
      }
      this.processInvalidSave(HCMDischargePlanningTabs, true);
      this.selectInvalidField = true;
      this.documentGenerateSelected = null; // reset document generation selection to null
    }
  }

  public selectedTabWithInfo(event) {
    this.selectedTabIndex = event?.detail.index + 1;
  }

  private saveData(saveAndClose?: boolean) {
    this.saveOnly = !saveAndClose ? 1 : null;
    this.updateAccessLog();
    this.subSink.sink = this.hcmApiService
      ?.setHCMDischargePlanning({
        Data: this.theData,
        ExtScreenData: withoutSecureCommentMarkers(this.extScreenData),
        SaveOnly: this.saveOnly,
      })
      .subscribe((response) => {
        if (response !== -1) {
          if (response > 0) {
            this.theData.OID = response;
          }
          if (this.saveAndCloseStatus) {
            this.onClosePillRemoveDocDetails(this.storageKey);
          }

          this.afterSuccessfulSave(true, !this.saveAndCloseStatus, null, this.documentGenerateSelected);
          if (this.documentGenerateSelected !== null) {
            this.accessLogAdd(AccessLogAction.Create, this.accessLog, this.functionCode, this.theData);
            this.AccessLogSaved = true;
            if (this.documentGenerateSelected === 'singleDocument') {
              this.headerComponent?.generateDocumentsComponent?.loadSingleDocument();
            } else if (this.documentGenerateSelected === 'groupDocument') {
              this.headerComponent?.generateDocumentsComponent.loadGroupDocument();
            }
            this.documentGenerateSelected = null; // reset document generation selection to null
            this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
            this.theForm?.markAsPristine();
            return;
          }

          of({})
            .pipe(delay(10), take(1))
            .subscribe(() => {
              this.submittedInvalid = false;
              this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
              this.theForm?.markAsPristine();
              this.child?.theForm.markAsPristine();
            });
        } else {
          this.toastService.ErrorToast();
          this.documentGenerateSelected = null; // reset document generation selection to null
        }
      });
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
    const docCtrl = this.theForm?.get('documentList');
    const discCtrl = this.theForm?.get('DischargePlanningComments');
    if (
      (this.sidebarDocEnabled && docCtrl?.enabled && docCtrl?.invalid) ||
      (this.sidebarEnabled && discCtrl?.enabled && discCtrl?.invalid)
    ) {
      return;
    }
    if (!this.sidebarEnabled || (this.sidebarEnabled && discCtrl?.valid) || this.isInquiryMode) {
      if (this.sidebarDocEnabled) {
        this.sidebarCommentService.setDocumentSidebarStatus(false);
        this.sidebarDocEnabled = false;
      }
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

  public updateTabfromAssesment(data: { selectedIndex: { ID: number; Status: boolean }; gridname: string }) {
    // Extract the grid name and ID from the data
    const { gridname, selectedIndex } = data;

    // Ensure the data contains the expected properties
    if (gridname && selectedIndex !== undefined) {
      this.customTableSelection[gridname] = selectedIndex;
    }
  }

  public registerForSidebarComments() {
    if (this.theForm?.get('DischargePlanningComments').value) this.hasOldComments = true;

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
              filterTemplates: DictFilter?.DischargePlanning,
              templateFunction: 'DischargePlanning',
              commentsData: this.theForm?.get('DischargePlanningComments')?.value,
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
        this.theForm?.get('DischargePlanningComments')?.patchValue(commentsData);
        this.theForm?.updateValueAndValidity();
        this.theForm?.get('DischargePlanningComments').markAsDirty();
      });
  }

  private updateAccessLog() {
    /**
     * Manulally we are modifying access log
     * IF formOID is 0 or undefined we are saving a new form else modifying a existing form */

    if (this.theData.OID === 0 || this.theData?.OID === undefined) {
      this.accessLogAdd(AccessLogAction.Create, this.accessLog, this.functionCode, this.theData);
    } else {
      this.accessLogApi(AccessLogAction.Modify);
    }
    /**End */
  }
  private formatCommentsFormControls() {
    const reviwerCtrl = this.theForm.get('DischargePlanningComments');
    if (reviwerCtrl?.value) {
      reviwerCtrl.setValue(reviwerCtrl.value.replace('\u0004', ''));
    }
  }

  private accessLogApi(action, oid = null) {
    this.accessLog.Action = action;
    this.accessLog.OID = oid;
    // AB#1778958: the save is its own finished row (AccessLogService closes it as it is written). It inherited
    // EntryLog/DataSaved from the page's last post, so it was an entry that never got a Date/Time Out, or an exit
    // against the record OID. Not on subSink, so a Save & Close teardown cannot cancel it.
    this.accessLog.EntryLog = true;
    this.accessLog.DataSaved = true;
    this.accesslogService.addAuditLog(this.accessLog).subscribe((response) => {});
  }
  public registerForSidebarDocument() {
    this.subSink.sink = this.sidebarCommentService
      .getDocumentSidebarStatus()
      .pipe(
        tap((status: boolean) => {
          this.sidebarDocEnabled = status;
          if (status) {
            this.sidebarCommentService.setDocumentDetails({
              documentList: this.theForm.get('documentList'),
              patientOID: this.patientOID,
              encounterOID: this.encounterOID,
              episodeOID: this.episodeOID,
              documentLength: this.documentLength,
              functionCode: this.functionCode,
              isInquiryMode: this.isInquiryMode,
              id: 'sidebarDocument',
            });
          }
        })
      )
      .subscribe();
  }
  documentListToasts(event: number) {
    this.documentLength = event;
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
    const docCtrl = this.theForm?.get('documentList');
    const discCtrl = this.theForm?.get('DischargePlanningComments');
    if (
      (this.sidebarEnabled && discCtrl?.enabled && discCtrl?.invalid) ||
      (this.sidebarDocEnabled && docCtrl?.enabled && docCtrl?.invalid)
    ) {
      return;
    }
    this.sidebarCommentService.setCommentSidebarStatus(false);
    this.sidebarEnabled = false;
    this.sidebarCommentService.setDocumentSidebarStatus(!this.sidebarDocEnabled);
  }
  validateForm(event) {
    this.documentGenerateSelected = event;
    this.saveForm();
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
}

export class AppRouteReuseStrategy extends BaseRouteReuseStrategy {
  public shouldReuseRoute(future: ActivatedRouteSnapshot, curr: ActivatedRouteSnapshot): boolean {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return future.routeConfig === curr.routeConfig || future.data.reuseComponent;
  }
}
