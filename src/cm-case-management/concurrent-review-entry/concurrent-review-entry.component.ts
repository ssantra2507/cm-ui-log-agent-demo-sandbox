/* eslint-disable @typescript-eslint/no-unused-vars */
import {
  AfterViewInit,
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectorRef,
  Component,
  EffectRef,
  OnDestroy,
  OnInit,
  Output,
  ViewChild,
  ViewEncapsulation,
  effect,
} from '@angular/core';
import { FormBuilder, FormGroup, UntypedFormArray, UntypedFormGroup, Validators } from '@angular/forms';
import _cloneDeep from 'lodash/cloneDeep';
import { Router, ActivatedRoute, Route, RouteReuseStrategy } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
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
  FacilityCriteriaAssignment,
  HCMConcurrentReview,
  HCMConcurrentReviewConcurrentReviews,
  HCMConcurrentReviewHCMExtendedScreen,
  HCMConcurrentReviewPayer,
  HCMService,
  MidasFunctions,
  MultipleDictLookupResults,
  UserFormForm,
  CoreService as ApiCoreService,
  ReporTrackDocumentListQuery,
  ReporTrackDocumentListItem,
} from 'projects/cm-midas-api';
import { HCMConcurrentReviewStorageEntity } from 'src/cm-model/concurrent-review';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { BehaviorSubject, Subscription, delay, filter, finalize, forkJoin, map, of, take, tap } from 'rxjs';
import { CommentsObj } from 'src/cm-model/sidebarComments';
import { CommonModule, DatePipe, UpperCasePipe } from '@angular/common';
import { DocumentService } from 'src/cm-services/core/document.service';
import { Utilities, isEmpty, isIOSDevice } from 'src/cm-core/classes/utilities';
import {
  MessageComponent,
  MessageIcon,
  MessageButtonType,
  MessageAction,
} from 'src/cm-core/modal/message/message.component';
import { DictLookupAndLookupResults, DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { Location } from '@angular/common';
import { warningMessages } from 'src/cm-core/classes/constant';
import {
  GetHCMTabReference,
  HCMTabs,
  HCMConcurrentReviewKeys,
  HCMConcurrentReviewConcurrentReviewsKeys,
  subTabs,
  commentControlKeys,
  hcmRequiredKeys,
  keysBindedWithModel,
} from 'src/cm-model/hcm-model';
import { Patient } from 'src/cm-model/patient';
import { DocumentListComponent } from 'src/cm-app/app/ui/document-list/document-list.component';
import { GenerateDocumentsComponent } from 'src/cm-app/app/ui/generate-documents/generate-documents.component';
import { ModuleInfo } from 'src/cm-model/documen-generate';
import { PatientInfo } from 'src/cm-model/patient-info.model';
import { UserFieldsComponent } from 'src/cm-core/tabcomponents/user-fields/user-fields.component';
import { NavigatePillsService } from 'src/cm-services/app/navigate-pills.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { SelectFirstInvalidDirective } from 'src/cm-core/directives/select-first-invalid.directive';
import { ScriptLoaderService } from 'src/cm-services/core/script-loader.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { FooterComponent } from '../concurrent-review-entry/footer/footer.component';
import { HeaderComponent } from '../concurrent-review-entry/header/header.component';
import { GeneralTabComponent } from '../concurrent-review-entry/general-tab/general-tab.component';
import { ConcurrentReferralComponent } from '../concurrent-review-entry/concurrent-referral/concurrent-referral.component';
import { StatusComponent } from '../concurrent-review-entry/details/status/status.component'; //'../details/status/status.component';
import { SeriesGeneralComponent } from '../concurrent-review-entry/series/series-general/series-general.component';
import { CmCaseManagementService } from '../cm-case-management.service';
import { MCGTabComponent } from './mcg-tab/mcg-tab.component';
import { PayerInformationComponent } from './payer-information/payer-information.component';
import { InterqualMRSTabComponent } from './interqualMRS-tab/interqualMRS-tab.component';

export enum TabNames {
  General = 'General',
  Referral = 'Referral',
  InterQual = 'InterQual',
  MCG = 'MCG',
  ReviewUserFields = 'Review user fields',
}
@Component({
  selector: 'cm-app-concurrent-review-entry',
  standalone: true,
  imports: [
    CommonModule,
    NgxSpinnerModule,
    CmCoreModule,
    FooterComponent,
    HeaderComponent,
    GeneralTabComponent,
    StatusComponent,
    ConcurrentReferralComponent,
    MCGTabComponent,
    UpperCasePipe,
    SeriesGeneralComponent,
    PayerInformationComponent,
    InterqualMRSTabComponent,
    SelectFirstInvalidDirective,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './concurrent-review-entry.component.html',
  styleUrl: './concurrent-review-entry.component.scss',
  providers: [DatePipe],
})
export class ConcurrentReviewEntryComponent
  extends ModuleComponent<HCMConcurrentReview, HCMConcurrentReviewStorageEntity>
  implements OnInit, OnDestroy, AfterViewInit
{
  @ViewChild('seriesUserFieldsTab') seriesUserFields: UserFieldsComponent;
  /**Generate Document button related  */
  @ViewChild(GenerateDocumentsComponent) generateDocumentsComponent!: GenerateDocumentsComponent;
  @ViewChild(HeaderComponent) headerComponent!: HeaderComponent;
  @ViewChild(DocumentListComponent) documentListComponent!: DocumentListComponent;
  /** Container for the episode user fields form */
  public documentGenerateSelectied: string = null;
  public functionCodeDocumentList: MidasFunctions;
  public episodeExtScreenData: UserFormForm = {};
  public hcmNewSubscription;
  /** Container for the series user fields form */
  public seriesExtScreenData: UserFormForm = {};

  public isAccordionExpanded = {
    detailsAccordion: true,
    seriesDetailsAccordion: true,
    PayerInfoAccordion: true,
  };
  public isTabDevice: boolean;
  public status: string;
  public statusControl: string;
  public multiSelectData = {
    SeverityOfIllness: [],
    IntensityOfService: [],
    Reasons: [],
  };

  public sidebarEnabled: boolean = false;
  protected reviewDate: string = '';
  public saveClicked: boolean = false;
  private saved: boolean = false;
  public edit: boolean = false;
  public disableFieldsOnCompleteStatus;
  public symplrAccordionState: number | number[];
  public isInquiryCheck: boolean;
  public lockId?: number;
  public saveBtnDisabledStatus: boolean;
  public payerInfo: Array<HCMConcurrentReviewPayer> = [];
  public showMCGTab: boolean = false;
  public showInterQualMRSTab: boolean = false;
  public hcmLockSubscription: Subscription;
  public patientData: Patient;
  public isReviewHistroyEpisode: boolean = false;

  public interQualMRSTemplate = {
    INTERQUALCRITERIA: [this.emptyDictEntry],
    INTERQUALEpisodeDay: [this.emptyDictEntry],
    INTERQUALCRITERIASubset: [this.emptyDictEntry],
    INTERQUALCRITERIACriteriaStatus: [this.emptyDictEntry],
    INTERQUALINTENSITYSTATUS: [''],
    INTERQUALPRIORITY: [this.emptyDictEntry],
    INTERQUALREVIEWID: [''],
    INTERQUALDISCHARGESTATUS: [''],
    INTERQUALReviewStatus: [this.emptyDictEntry],
    INTERQUALReviewSource: [this.emptyDictEntry],
    INTERQUALReviewExpiration: [''],
    INTERQUALReviewRESULTS: [''],
    INTERQUALSEVERITYSTATUS: [''],
    INTERQUALTYPEOFREVIEW: [this.emptyDictEntry],
  };

  public millimanGuidelinesTemplate = {
    MillimanGuideline: [this.emptyDictEntry],
    MillimanGuidelineCareDate: [''],
    MillimanGuidelineCode: [''],
    MillimanGuidelineDay: [''],
    MillimanGuidelineDocument: [this.emptyDictEntry],
    MillimanGuidelineEdition: [''],
    MillimanGuidelineHSIM: [''],
    MillimanGuidelineLOS: [''],
    MillimanGuidelineName: [''],
    MillimanGuidelineStatus: [this.emptyDictEntry],
    MillimanGuidelineVolDesc: [''],
  };
  public Files = {
    File: { OID: 0, Code: '', Name: '' },
  };
  private saveAndCloseStatus: boolean = false;
  private nextReviewDate: string = '';

  public lastCommentStatus: boolean = false;
  private hasOldComments: boolean = false;
  public patientInfo: PatientInfo | null = null;
  public isDOMReady = new BehaviorSubject<boolean>(false);

  public readOnlyUser: boolean = false;
  public documentLength: number = 0;
  public valueData: ReporTrackDocumentListQuery;
  public countEffect: EffectRef;
  public documentSidebarEnabled: boolean = false;
  public theDocumentData: ReporTrackDocumentListItem[] = [];
  moduleInfo: ModuleInfo;
  public concurrentaccesslogID: number;
  focusInvalidInEntry = false;
  saveOnly: number;
  public isInvalidDocSidebar: boolean = false;
  public lastDocumentStatus: boolean = false;
  public isDoclistOpen: boolean = false;
  constructor(
    authenticationService: AuthenticationService,
    private apiCoreService: ApiCoreService,
    private datePipe: DatePipe,
    patientService: PatientService,
    private scriptLoader: ScriptLoaderService,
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
    protected sidebarCommentService: SidebarCommentsService,
    public documentService: DocumentService,
    public cdRef: ChangeDetectorRef,
    private hcmApiService: HCMService,
    private worklistService: WorklistService,
    private location: Location,
    private navigationPillsService: NavigatePillsService,
    private uiControlService?: UIControlComponentService,
    private cmcasemanagement?: CmCaseManagementService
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
      CMFunctionsTree.ConcurrentReview,
      helpService,
      toastService
    );
    this.countEffect = effect(() => {
      const triggerCount = this.coreService.countOfDocument();
      if (triggerCount) {
        this.countOfList(this.valueData);
      }
    });
    this.formName = 'Concurrent Review';
    this.isTabDevice = isIOSDevice();
  }

  public async ngOnInit() {
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.replaceAppVarKeys = { ElapsedTimePAToDspositn: 'PAToDispositionElapsedNumber' };
    await this.beforeOnInit();
    this.getSecureComments();
    this.isInquiryCheck = this.isInquiryMode;
    if (this.navigationPillsService.fromNewReview) {
      if (this.theForm?.dirty && this.episodeOID !== 0) {
        this.closeOption();
      } else {
        this.navigateToRoute();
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

    /* hide and show InterqualMRS and MCG Tabs based on Facility Criteria assignment*/
    this.subSink.sink = this.hcmApiService
      .getFacilityCriteria(this.patient?.Info?.EncFacility?.OID)
      .subscribe((res) => {
        if (res) {
          this.showAndHideTabs(res);
        }
      });
    this.isDOMReady.pipe(delay(100)).subscribe((val) => {
      if (val) {
        this.setActiveTab();
      }
    });
  }

  ngAfterViewInit() {
    setTimeout(() => {
      this.registerForSidebarDocument();
      this.sidebarCommentService?.setDocumentSidebarStatus(false);
    });
    setTimeout(() => {
      this.registerForSidebarComments();
      if (this.sidebarEnabled) {
        this.sidebarCommentService.setCommentSidebarStatus(true);
      }

      this.subSink.add(
        ...Utilities.setupAppVarComboWithSubscription(
          this.theForm.get('DateOfReview'),
          this.theForm.get('TimeOfReview'),
          this.theForm.get('DateTimeReview')
        )
      );
      this.subSink.add(
        ...Utilities.setupAppVarComboWithSubscription(
          this.theForm.get('DispositionDate'),
          this.theForm.get('DispositionTime'),
          this.theForm.get('DateTimeDisposition')
        )
      );
      this.subSink.add(
        ...Utilities.setupAppVarComboWithSubscription(
          this.theForm.get('DateToPA'),
          this.theForm.get('PATime'),
          this.theForm.get('DateTimePA')
        )
      );
    }, 250);
  }

  protected onAssignedField(fromStorage?: boolean): void {
    this.assignArrayTemplate('InterQualMRS', this.interQualMRSTemplate);
    this.assignArrayTemplate('MillimanGuidelines', this.millimanGuidelinesTemplate);
    this.assignArrayValueToTemplate('Files', this.Files);
    if ((this.status !== 'New' && (this.episodeOID !== 0 || this.episodeOID !== null)) || fromStorage) {
      super.onAssignedField(fromStorage);
    }
  }

  /** Adds records to a form group for "grid" controls. As many as records in data + 1 (for new row) */
  protected assignArrayTemplate(propertyName: string, propertyTemplate, nestedTemplate = false): void {
    if (this.theData?.ConcurrentReviews) {
      if (!this.theData?.ConcurrentReviews[0][propertyName]) {
        // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion
        this.theData[propertyName as string] = [];
      }
      // Remove any pre-existing form array data from previously accessed review entries
      const formArray = this.theForm.get(propertyName) as UntypedFormArray;
      formArray.clear();
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion
      for (let i = 0; i <= this.theData[propertyName]?.length; i++) {
        formArray.push(this.fb.group(propertyTemplate));
      }
    }
  }
  protected assignArrayValueToTemplate(propertyName: string, propertyTemplate, nestedTemplate = false): void {
    if (this.theData) {
      (this.theForm?.get(propertyName) as UntypedFormArray).clear();
      const formArray = this.theForm?.get(propertyName) as UntypedFormArray;
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion
      for (let i = 0; i < this.theData[propertyName as string]?.length; i++) {
        formArray.push(this.fb.group(propertyTemplate));
      }
    }
  }
  /**
   * Method to set the flag to show InterqualMRS and MCG Tabs based on FacilityCriteriaAssignment
   * Note: In CM Web or Angular, Tab orders between these 2 tabs doesn't matter, however Legacy follows the Tab order
   * @param facilityCriteria
   */
  protected showAndHideTabs(facilityCriteria: FacilityCriteriaAssignment) {
    this.subSink.sink = forkJoin([
      this.coreService.getSiteParameter('MCG GUIDELINES?'),
      this.coreService.getSiteParameter('INTERQUALMRS?'),
    ])
      .pipe(
        finalize(() => {
          if (this.selectedTab) this.isDOMReady.next(true);
        })
      )
      .subscribe((res) => {
        this.showMCGTab =
          res[0] === 'Y' && facilityCriteria.Milliman === 'Y' && facilityCriteria?.MillimanTabOrder > 0 ? true : false;
        this.showInterQualMRSTab =
          res[1] === 'Y' && facilityCriteria.InterQualMRS === 'Y' && facilityCriteria.InterQualTabOrderMRS > 0
            ? true
            : false;
        if (this.showInterQualMRSTab) {
          this.scriptLoader.loadScript('./assets/scripts/interqual-api.js', false, true);
        }
      });
  }

  protected loadTheData() {
    this.subSink.sink = this.hcmApiService
      ?.getHCMEntry(this.encounterOID, this.episodeOID, this.isInquiryMode)
      .subscribe((response: HCMConcurrentReviewHCMExtendedScreen) => {
        let tempLockID = 0;
        if (this.theData?.LockID !== 0 && this.isReviewHistroyEpisode) {
          tempLockID = this.theData?.LockID;
        }
        this.theData = response?.Data;
        if (this.theData?.LockID === 0 && tempLockID !== 0) this.theData.LockID = tempLockID;
        this.openItemsService.setItemLockId(this.footerItemIndex, this.theData.LockID);
        this.userFieldExtraKeys.push(this.theData?.ConcurrentReviews[0]?.EpisodeExtScreenID);
        this.payerInfo = response?.Data?.Payers || [];
        this.seriesExtScreenData = response?.SeriesExtendedScreenData;
        this.episodeExtScreenData = response?.EpisodeExtendedScreenData;
        this.reviewDate = this.theData?.ConcurrentReviews[0]?.DateOfReview;
        this.status = this.theData?.ConcurrentReviews[0]?.Completed
          ? this.theData?.ConcurrentReviews[0]?.Completed
          : 'New';
        this.statusControl = this.status;
        this.saveBtnDisabledStatus = this.status === 'Complete';
        if (!this.isInquiryMode) {
          if (this.status === 'Complete' && !this.edit) {
            this.disableFieldsOnCompleteStatus = true;
          } else {
            this.disableFieldsOnCompleteStatus = false;
          }
        } else {
          this.disableFieldsOnCompleteStatus = true;
          //check if user has readOnlyAccess--if isinquirymode is true and form is not locked, then do not show form locked message
          if (this.theData.LockID !== 0 && this.theData.LockID !== undefined) {
            this.readOnlyUser = true;
          }
        }
        this.theData.ConcurrentReviews[0].PendingReason =
          this.theData?.ConcurrentReviews[0]?.Completed === 'Complete'
            ? ''
            : this.theData?.ConcurrentReviews[0]?.PendingReason;

        /**Auto populate 'reviewed by && review location' field when review is loaded from worklist- Only for new review review
         * Update review by when  Episode id is not 0 and Review by details are empty then its a system generated review.
         * 2nd scenario is when episode id 0 and user is redirected from worklist
         */
        if (this.worklistService?.loadHCMFromWorklist) {
          if (
            !this.theData?.ConcurrentReviews[0]?.ReviewedBy ||
            (this.theData?.ConcurrentReviews[0]?.ReviewedBy?.Name === '' &&
              this.theData?.ConcurrentReviews[0]?.ReviewedBy?.OID === 0)
          )
            this.theData.ConcurrentReviews[0].ReviewedBy = this.worklistService?.selectedReviewer;

          if (!this.theData?.ConcurrentReviews[0]?.ReviewLocation)
            this.theData.ConcurrentReviews[0].ReviewLocation = this.worklistService?.selectedLocation;
        }
        /**Ends */
        this.theData = { ...this.theData, ...this.theData?.ConcurrentReviews[0] };
        this.multiSelectData.IntensityOfService = this.theData?.ConcurrentReviews[0]?.IntensityOfService;
        this.multiSelectData.SeverityOfIllness = this.theData?.ConcurrentReviews[0]?.SeverityOfIllness;
        this.multiSelectData.Reasons = this.theData?.Reasons;
        this.nextReviewDate = this.theData?.DateOfNextReview;
        this.formState = this.status;
        if (this.theData?.ConcurrentReviews[0]?.ReviewerComments) this.hasOldComments = true;
        if (this.status !== 'New' || this.worklistService?.loadHCMFromWorklist) this.assignFields(false);
        this.theForm.patchValue(this.theData);
        this.spinner?.hide();
        if (this.theForm?.get('Completed')?.value === 'Pending') {
          this.theForm.get('Completed').setValue('N');
        } else if (this.theForm?.get('Completed')?.value === 'Complete') {
          this.theForm.get('Completed').setValue('Y');
          if (this.disableFieldsOnCompleteStatus || this.isInquiryMode) {
            this.theForm.disable();
          }
        }
        if (this.retriggerUF) {
          this.uiControlService?.setRetrigger('episodeUserFields');
          this.retriggerUF = false;
        }
        // below settimeout block temporary fix for concurrent review entry scroll issue
        setTimeout(() => {
          const scrollContainer = document.getElementsByClassName('scrollbar')[0];
          scrollContainer.setAttribute('style', 'overflow-y:auto;');
          if (this.status !== 'New') {
            this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
            this.theForm?.markAsPristine();
          }
        }, 700);
      });
    this.patientData = this.patient;
  }

  /**Accordion toggle Expand/Collapse Button */
  protected toggleExpandCollapseBtn(accordionName: string): void {
    this.isAccordionExpanded[accordionName] = !this.isAccordionExpanded[accordionName];
  }

  protected assignDataFromStorage(storedData) {
    this.subSink.sink = this.openItemsService?.pillCloseEvent?.subscribe((event: closePillEventData) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm(this.theForm, this.theData, this.accessLog, event.closeDirtyForm);
        this.navigationPillsService.fromNewReview = false;
      }
    });
    if (storedData) {
      this.patient = storedData?.patient;
      this.patientOID = storedData?.patientOID;
      this.patientService?.setPatient(this.patient);
      this.theData = storedData?.theData;
      this.seriesExtScreenData = storedData?.seriesExtScreenData;
      this.episodeExtScreenData = storedData?.episodeExtScreenData;
      let localReference;
      localReference = structuredClone(this.theData);
      this.multiSelectData.IntensityOfService = localReference?.IntensityOfService;
      this.multiSelectData.SeverityOfIllness = localReference?.SeverityOfIllness;
      this.sidebarEnabled = storedData?.commentSidebarState ?? false;
      this.status = structuredClone(storedData?.status);
      this.statusControl = structuredClone(storedData?.statusControl);
      this.edit = storedData?.edit;
      this.readOnlyUser = storedData?.readOnlyUser;
      this.disableFieldsOnCompleteStatus = storedData?.disableFieldsOnCompleteStatus;
      this.multiSelectData.Reasons = this.theData?.Reasons;
      this.isAccordionExpanded.PayerInfoAccordion = storedData?.accordionState?.payerAccordion;
      this.isAccordionExpanded.seriesDetailsAccordion = storedData?.accordionState?.seriesAccordion;
      this.isAccordionExpanded.detailsAccordion = storedData?.accordionState?.detailsAccordion;
      this.symplrAccordionState = storedData?.accordionState?.symplrAccordionState;
      this.payerInfo = storedData?.PayerInfo;
      this.saveBtnDisabledStatus = this.status === 'Complete' && this.edit === false ? true : false;
      this.isDirty = storedData.isDirty;
      this.setFormStatus();
      this.userFieldExtraKeys = storedData?.extraUserfieldIds;
      this.submittedInvalid = storedData?.submittedInvalid;
      this.documentSidebarEnabled = storedData?.documentSidebarState ?? false;
      this.isInvalidDocSidebar = storedData.isInvalidDocSidebar;
      if (this.isInvalidDocSidebar || this.documentSidebarEnabled) {
        this.sidebarCommentService.setDocumentSidebarStatus(true);
        this.isDoclistOpen = true;
      }
      // below settimeout block temporary fix for concurrent review entry scroll issue
      setTimeout(() => {
        const scrollContainer = document.getElementsByClassName('scrollbar')[0];
        scrollContainer?.setAttribute('style', 'overflow-y:auto;');
      }, 500);
    }
  }

  public getDataToStore(): string | HCMConcurrentReviewStorageEntity {
    this.updateModelFromForm();
    if (this.theData?.ConcurrentReviews[0]) {
      this.theData.ConcurrentReviews[0].InterQualMRS = this.theForm?.get('InterQualMRS')?.value;
    }
    const existingData = JSON.parse(sessionStorage.getItem(this.storageKey) || '{}');
    return {
      theData: this.theData,
      patient: this.patient,
      seriesExtScreenData: this.seriesUserFields?.userFieldsData(),
      episodeExtScreenData: this.episodeExtScreenData,
      patientOID: this.patientOID,
      status: this.status,
      statusControl: this.setFormStatusValue(this.theForm?.get('Completed')?.value),
      edit: this.edit,
      readOnlyUser: this.readOnlyUser,
      disableFieldsOnCompleteStatus: this.status === 'Complete' && this.edit === false ? true : false,
      commentSidebarState: this.lastCommentStatus,
      accordionState: {
        detailsAccordion: this.isAccordionExpanded?.detailsAccordion,
        payerAccordion: this.isAccordionExpanded?.PayerInfoAccordion,
        seriesAccordion: this.isAccordionExpanded?.seriesDetailsAccordion,
        symplrAccordionState: Array.isArray(this.symplrAccordionState)
          ? this.symplrAccordionState
          : [this.symplrAccordionState],
      },
      PayerInfo: this.payerInfo,
      selectedTab: this.selectedTab,
      isDirty: this.theForm.dirty,
      extraUserfieldIds: this.userFieldExtraKeys,
      submittedInvalid: this.submittedInvalid,
      documentSidebarState: this.lastDocumentStatus,
      isInvalidDocSidebar: existingData.invalidPage ? true : false,
    };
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

  private isValueExist(data) {
    let IsValid = false;
    if (data) {
      if (typeof data === 'object') {
        if (Array.isArray(data) && data.length) {
          const filterData = data.filter((obj) => !isEmpty(obj));
          IsValid = filterData.length > 0;
        } else {
          IsValid = isEmpty(data) ? false : true;
        }
      } else {
        IsValid = true;
      }
    }
    return IsValid;
  }

  private formatFormControls() {
    commentControlKeys.forEach((commentKey) => {
      const reviwerCtrl = this.theForm.get(commentKey);
      if (reviwerCtrl?.value) {
        reviwerCtrl.setValue(reviwerCtrl.value.replace('\u0004', ''));
      }
    });
  }

  private clearReviewData(concurrentReviewObj): HCMConcurrentReviewConcurrentReviews {
    Object.keys(concurrentReviewObj).forEach((formKey) => {
      const reviewObj = concurrentReviewObj[formKey];
      if (typeof reviewObj === 'object' && reviewObj.length) {
        concurrentReviewObj[formKey] = reviewObj.filter((formObj) => !isEmpty(formObj));
      }
    });

    return concurrentReviewObj as HCMConcurrentReviewConcurrentReviews;
  }

  private buildModelData(): HCMConcurrentReview {
    let ConcurrentReviewConcurrentReviewsObj: HCMConcurrentReviewConcurrentReviews =
      {} as HCMConcurrentReviewConcurrentReviews;
    this.formatFormControls();
    HCMConcurrentReviewConcurrentReviewsKeys.forEach((formKey) => {
      const formCtrl = this.theForm.get(formKey);
      if (formCtrl && this.isValueExist(formCtrl.value)) {
        ConcurrentReviewConcurrentReviewsObj[formKey] = formCtrl.value;
      } else if (
        keysBindedWithModel.indexOf(formKey) !== -1 &&
        this.theData.ConcurrentReviews[0][formKey] &&
        this.isValueExist(this.theData.ConcurrentReviews[0][formKey])
      ) {
        ConcurrentReviewConcurrentReviewsObj[formKey] = this.theData.ConcurrentReviews[0][formKey];
      }
    });

    let concurrentReviewDataObj: HCMConcurrentReview = {} as HCMConcurrentReview;
    HCMConcurrentReviewKeys.forEach((formKey) => {
      const formCtrl = this.theForm.get(formKey);
      if ((formCtrl && this.isValueExist(formCtrl.value)) || hcmRequiredKeys.indexOf(formKey) !== -1) {
        concurrentReviewDataObj[formKey] = formCtrl.value;
      } else if (this.theData[formKey] !== undefined && this.isValueExist(this.theData[formKey])) {
        concurrentReviewDataObj[formKey] = this.theData[formKey];
      }
    });
    concurrentReviewDataObj.ConcurrentReviews = [];
    const concurrentReviewData = this.clearReviewData(ConcurrentReviewConcurrentReviewsObj);
    concurrentReviewDataObj.ConcurrentReviews.push(concurrentReviewData);
    return concurrentReviewDataObj;
  }

  private async saveConcurrentReviewData() {
    this.resetStatusControls(true);
    this.saveOnly = this.closeEvent === 'Save' ? 1 : null;
    const concurrentData: HCMConcurrentReview = this.buildModelData();
    let postReviewData: HCMConcurrentReviewHCMExtendedScreen = {
      Data: concurrentData,
      SeriesExtendedScreenData: this.seriesUserFields?.userFieldsData(),
      EpisodeExtendedScreenData: this.child?.userFieldsData(),
      SaveOnly: this.saveOnly,
    };
    this.rulesService.setValidationDisplayStatus(true);
    this.rulesService.setclikedsaveformStatus(true);

    // Save document list data directly
    this.processSessionStorageData();
    this.documentListSave();

    const userFieldRulesPassed = await this.child?.processOnSaveRules();
    if (userFieldRulesPassed) {
      const seriesUserFieldRulesPassed = await this.seriesUserFields?.processOnSaveRules();
      if (seriesUserFieldRulesPassed) {
        if (this.status === 'New') {
          this.accessLogAdd(AccessLogAction.Create, this.accessLog, this.functionCode, this.theData);
        } else {
          this.accessLogApi(AccessLogAction.Modify);
        }
        this.subSink.sink = this.hcmApiService?.setHCMEntry(this.episodeOID, postReviewData).subscribe((res) => {
          /** Generate document button click execution block */
          if (this.documentGenerateSelectied !== null) {
            this.accessLogAdd(AccessLogAction.Modify, this.accessLog, this.functionCode, this.theData);
            this.onClosePillRemoveDocDetails(this.storageKey);

            if (this.documentGenerateSelectied === 'singleDocument') {
              this.headerComponent?.generateDocumentsComponent.loadSingleDocument();
            } else if (this.documentGenerateSelectied === 'groupDocument') {
              this.headerComponent?.generateDocumentsComponent.loadGroupDocument();
            }
            this.afterSave(res, this.documentGenerateSelectied);
            this.documentGenerateSelectied = null; // reset document generation selection to null
            this.moduleInfo.EpisodeOID = this.episodeOID.toString();
            this.cd.detectChanges();
            this.theForm?.markAsPristine();
            this.child?.theForm.markAsPristine();
            return;
          }
          /** End */
          this.afterSave(res, this.documentGenerateSelectied);
        });
      } else {
        this.resetStatusControls(false);
      }
    } else {
      this.resetStatusControls(false);
    }
  }

  /**
   *
   * @param res - Response from setHCMEntry API
   * @param documentGenerateSelectied - Document generation type selected: singleDocument/groupDocument/null
   */
  private afterSave(res, documentGenerateSelectied) {
    if (res?.OID) {
      this.status = structuredClone(this.theForm?.get('Completed')?.value);
      this.statusControl = this.status;
      this.disableFieldsOnCompleteStatus = this.status === 'Complete';
      this.saveBtnDisabledStatus = this.status === 'Complete';
      this.episodeOID = res?.SubOID;
      if (!this.isReviewHistroyEpisode) {
        this.navigationPillsService.concurrentReviewEpisodeOID = this.episodeOID;
      }
      this.edit = false;

      if (this.closeEvent === 'SaveClose') {
        this.afterSuccessfulSave(true);
      } else {
        if (!documentGenerateSelectied) {
          this.toastService.successToast();
        }
        if (this.isReviewHistroyEpisode) {
          this.isReviewHistroyEpisode = false;
          this.episodeOID = this.navigationPillsService.concurrentReviewEpisodeOID;
          this.loadTheData();
        }
        this.resetStatusControls(false);
        this.rewriteURL();
      }

      of({})
        .pipe(delay(10))
        .subscribe(() => {
          this.submittedInvalid = false;
          this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
          this.theForm?.markAsPristine();
        });
    }
  }
  private resetStatusControls(reset: boolean) {
    const statusMap = {
      Y: 'Complete',
      N: 'Pending',
      Complete: 'Y',
      Pending: 'N',
    };

    const currentValue = this.theForm?.get('Completed')?.value;
    if (reset && (currentValue === 'Y' || currentValue === 'N')) {
      this.theForm.get('Completed').setValue(statusMap[currentValue]);
    } else if (!reset && (currentValue === 'Complete' || currentValue === 'Pending')) {
      this.theForm.get('Completed').setValue(statusMap[currentValue]);
    }
  }

  private dataLoaded() {
    this.theForm?.markAsPristine();
  }

  private accessLogApi(action, oid = null) {
    this.accessLog.Action = action;
    this.accessLog.OID = oid;
    this.subSink.sink = this.accesslogService.addAuditLog(this.accessLog).subscribe((response) => {
      this.concurrentaccesslogID = response;
    });
  }
  private validateNextReviewState() {
    if (this.theForm?.get('Completed')?.value === 'Pending' || this.theForm?.get('Completed')?.value === 'N') {
      const modalOptions = Utilities?.getModalOptions<MessageComponent>(
        {
          message: `${warningMessages?.concurrentNextReviewDatePart1} ${this.nextReviewDate} ${warningMessages?.concurrentNextReviewDatePart2}`,
          icon: MessageIcon.warning,
          responseButtons: [
            { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType?.tertiary, action: MessageAction?.close },
            { text: 'Ok', value: 'Ok', buttonType: MessageButtonType.primary, action: MessageAction.save },
          ],
        },
        'message-dialog'
      );

      this.saveWarningRef = this.modalService?.show(MessageComponent, modalOptions);

      this.cancelSubscription = this.modalService?.onHide?.subscribe(() => {
        // Hide if saveWarningRef is still open.

        if (this.cancelSubscription) {
          this.cancelSubscription?.unsubscribe();
        }
        if (this.saveWarningRef?.content?.value === 'Cancel') {
          this.documentGenerateSelectied = null;
        }

        if (this.saveWarningRef?.content?.value === 'Ok') {
          this.saveAndCloseStatus = true;
          this.theForm?.get('DateOfNextReview')?.setValue('');
          this.theData.DateOfNextReview = '';
          this.saveConcurrentReviewData();
          this.nextReviewDate = '';
        }
      });
    } else {
      this.saveConcurrentReviewData();
    }
  }

  /** for saving form details */
  /** Changing Status value to differentiate b/w Save&close and save&continue
   * @param status - true or false
   */

  public saveForm(status: boolean = false) {
    this.updateModelFromForm();
    this.beforeSave();
    this.saveAndCloseStatus = status;
    this.closeEvent = status ? 'SaveClose' : 'Save';
    this.saveClicked = true;
    this.rulesService.setclikedsaveformStatus(true);
    this.spinner?.hide();

    // Check for DocumentComment validation errors using document-list component
    const documentValidation = this.documentListComponent?.validateDocumentComments() || {
      hasError: false,
      firstErrorIndex: -1,
    };
    const hasDocumentCommentError = documentValidation.hasError;

    if (this.theForm?.valid && !this.validateMultiplUserFields() && !hasDocumentCommentError) {
      if (this.nextReviewDate) {
        this.validateNextReviewState();
      } else {
        this.saveConcurrentReviewData();
      }

      this.removeWarning();
    } else {
      this.submittedInvalid = true;
      this.checkReviewStatus();
      this.processInvalidSave(HCMTabs);
      this.subTabValidation(subTabs, true);
      this.ErrorAccordionSettings();
      /**
       * Sub accordion switching does work well when both subaccordions are collapsed.
       * Need to manually open the General subaccordion if Genarl is collapsed or both are collapsed.
       */
      const generalTab = this.accordionOrSubTab?.first?.nativeElement?.children[0];
      if (
        this.subtabInvalidTabID === 0 &&
        generalTab?.classList?.contains('midastab-invalid') &&
        generalTab?.querySelector('button')?.classList?.contains('sympl-accordion-item-header-collapsed')
      ) {
        generalTab.querySelector('button')?.click();
      }
      this.focusInvalidInEntry = true;
      this.documentGenerateSelectied = null; // reset document generation selection to null
    }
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
  private checkReviewStatus() {
    const formControlName = 'Completed';
    if (!this.theForm?.get(formControlName)?.value) {
      this.showFieldMandatoryWarning('status');
    }
  }

  protected cleanUpForm(): void {}

  protected getTabReferences(): { ByField; ByTab? } {
    return GetHCMTabReference();
  }

  protected getReactiveForm(): FormGroup {
    return this.fb.group({
      // General Tab
      DateOfReview: [
        '',
        [
          Validators.required,
          this.customValidators?.dateSyntaxValidator(),
          this.customValidators?.noFutureDateValidator(),
          this.customValidators?.notAfterOtherDateValidator('DateOfNextReview', 'next review date'),
        ],
      ],
      TimeOfReview: ['', [this.customValidators?.validateTime()]],
      CareDate: [
        '',
        [
          this.customValidators?.dateSyntaxValidator(),
          this.customValidators?.isAfterEncounterEndDate(this.patientService),
        ],
      ],
      LevelOfCare: [this.emptyDictEntry],
      ReviewCategory: [this.emptyDictEntry],
      ReviewedBy: ['', [this.customValidators?.dictionaryRequiredValidator(), Validators.required]],
      ReviewLocation: [this.emptyDictEntry],
      SeverityOfIllness: this.fb.array(
        [
          this.fb.group({
            SeverityOfIllness: this.emptyDictEntry,
          }),
        ],
        [this.customValidators?.noDuplicateValidator('SeverityOfIllness')]
      ),
      IntensityOfService: this.fb.array([], [this.customValidators?.noDuplicateValidator('IntensityOfService')]),
      //Series Details - General
      AdmitReview: [this.emptyDictEntry],
      Priority: [''],
      DiagnosticCategory: [this.emptyDictEntry],
      Reasons: this.fb.array([], [this.customValidators?.noDuplicateValidator('Reason')]),
      HCMDiagnosis: ['', this.customValidators?.noInvalidCacheCharacters()],
      HCMProcedure: ['', this.customValidators?.noInvalidCacheCharacters()],
      DRGHCM: [this.emptyDictEntry],
      LOSGeometric: [''],
      LOS: [''],
      CDIWorkingDRG: [''],
      CDIGeometricLOS: [''],
      CDIArithmeticLOS: [''],
      // Payers Tab
      Payers: this.fb.array([]),

      // Comments Tab
      ReviewerComments: ['', this.customValidators?.noInvalidCacheCharacters()],
      // Referral Tab
      DateToPA: [
        '',
        [
          this.customValidators?.dateSyntaxValidator(),
          this.customValidators?.notBeforeOtherDateValidator('DateOfReview', 'Date of Review'),
          this.customValidators?.notAfterOtherDateValidator('DispositionDate', 'Disposition date'),
        ],
      ],
      PATime: [
        '',
        [
          this.customValidators?.validateTime(),
          this.customValidators?.notBeforeTimeValidater(
            'DateToPA',
            'DispositionTime',
            'DispositionDate',
            'PA Time is later than Disposition Time'
          ),
        ],
      ],
      ReferralReason: [this.emptyDictEntry],
      PAPhysicianAdvisor: [this.emptyDictEntry],
      HCMDisposition: [this.emptyDictEntry],
      DispositionDate: [
        '',
        [
          this.customValidators?.dateSyntaxValidator(),
          this.customValidators?.notBeforeOtherDateValidator('DateToPA', 'PA date', 'Disposition date'),
        ],
      ],
      DispositionTime: [
        '',
        [
          this.customValidators?.validateTime(),
          this.customValidators?.notAfterTimeValidater(
            'DateToPA',
            'PATime',
            'DispositionDate',
            'Disposition time is earlier than PA time '
          ),
        ],
      ],
      ElapsedTimePAToDspositn: [''],
      PAComments: ['', this.customValidators.noInvalidCacheCharacters()],
      //Interqual MRS tab

      InterQualMRS: this.fb.array([
        this.fb.group({
          INTERQUALCRITERIA: [this.emptyDictEntry],
          INTERQUALEpisodeDay: [this.emptyDictEntry],
          INTERQUALCRITERIASubset: [this.emptyDictEntry],
          INTERQUALCRITERIACriteriaStatus: [this.emptyDictEntry],
          INTERQUALINTENSITYSTATUS: [''],
          INTERQUALPRIORITY: [this.emptyDictEntry],
          INTERQUALREVIEWID: [''],
          INTERQUALDISCHARGESTATUS: [''],
          INTERQUALReviewStatus: [this.emptyDictEntry],
          INTERQUALReviewSource: [this.emptyDictEntry],
          INTERQUALReviewExpiration: [''],
          INTERQUALReviewRESULTS: [''],
          INTERQUALSEVERITYSTATUS: [''],
          INTERQUALTYPEOFREVIEW: [this.emptyDictEntry],
        }),
      ]),

      PendingReason: ['', this.customValidators?.noInvalidCacheCharacters()],
      Completed: ['', Validators.required],
      DateOfNextReview: [
        '',
        [
          this.customValidators?.dateSyntaxValidator(),
          this.customValidators?.noPastDateValidator(true),
          this.customValidators?.notBeforeOtherDateValidator('DateOfReview', 'Review date'),
        ],
      ],
      MillimanGuidelines: this.fb.array([
        this.fb.group({
          MillimanGuidelineCareDate: [''],
          MillimanGuideline: [this.emptyDictEntry],
          MillimanGuidelineLOS: [''],
          MillimanGuidelineCode: [''],
          MillimanGuidelineDocument: [this.emptyDictEntry],
          MillimanGuidelineStatus: [this.emptyDictEntry],
          MillimanGuidelineDay: [''],
          MillimanGuidelineEdition: [''],
          MillimanGuidelineHSIM: [''],
          MillimanGuidelineName: [''],
          MillimanGuidelineVolDesc: [''],
        }),
      ]),
      MillimanResults: [''],
      Files: this.fb.array([]),
      LockMessage: [''],
      LastWorklistRoom: [''],
      LastUpdateHCMConcurrent: [''],
      LastUpdateHCMCert: [''],
      LastWorklistLocation: [this.emptyDictEntry],
      DateTimeReview: '',
      DateTimeDisposition: '',
      DateTimePA: '',
      PAToDispositionElapsedNumber: 0,
    });
  }

  public onUIchangedate() {
    // eslint-disable-next-line @typescript-eslint/dot-notation
    this.theForm?.controls['DateOfNextReview']?.updateValueAndValidity();
    // eslint-disable-next-line @typescript-eslint/dot-notation
    this.theForm.controls['DateOfReview']?.updateValueAndValidity();
  }

  toggleCommentSidebar() {
    if (
      (this.documentSidebarEnabled && !this.theForm?.get?.('documentList')?.valid) ||
      (this.sidebarEnabled && !this.theForm?.get('ReviewerComments')?.valid)
    ) {
      return;
    }
    if (
      !this.sidebarEnabled ||
      (this.sidebarEnabled && this.theForm?.get('ReviewerComments')?.valid) ||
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
    if (this.theForm?.get('ReviewerComments').value) this.hasOldComments = true;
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
              templateFunction: 'HCMConcurrentReview',
              commentsData: this.theForm?.get('ReviewerComments').value,
              overrideSecure: this.secureOverride,
              id: 'sidebarComment',
              inSidebar: true,
              showNewCommentLabel: true,
              isInquiryMode: this.isInquiryMode,
              disableFields: this.disableFieldsOnCompleteStatus,
              hasOldComments: this.hasOldComments,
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
        this.theForm?.get('ReviewerComments')?.patchValue(commentsData);
        this.theForm?.updateValueAndValidity();
      });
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
      ?.getSecureComment('HCMCONCURRENTREVIEW_CONCURRENTREVIEWS.REVIEWERCOMMENTS')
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
    this.registerForSidebarComments();
    this.registerForSidebarDocument();
    this.retriggerUF = true;
    this.uiControlService?.setRetrigger('episodeUserFields');
  }

  ngOnDestroy(): void {
    this.lastCommentStatus = this.sidebarEnabled;
    this.lastDocumentStatus = this.documentSidebarEnabled;
    this.sidebarCommentService.setCommentSidebarStatus(false);
    this.sidebarCommentService.setDocumentSidebarStatus(false);
    this.isDoclistOpen = false;
    this.countEffect.destroy();
    this.coreService.countOfDocument?.set(false);
    window.removeEventListener('storage', this.storageListener);
    super.ngOnDestroy();
    if (this.finalCleanUpForDocList) {
      this.onClosePillRemoveDocDetails(this.storageKey);
    }
    super.ngOnDestroy();
    this.subSink.unsubscribe();
  }

  showNewMessage(): void {
    this.hcmNewSubscription = this.openMessage(
      'Midas',
      'You cannot perform a review with a future review date.',
      // 'You may not perform a review with a future review date.',
      MessageIcon.warning,
      [{ text: 'Ok', value: 'Ok', buttonType: MessageButtonType.secondary, action: MessageAction.close }]
    )
      .pipe(take(1))
      .subscribe(() => {
        this.spinner?.hide();
      });
  }

  public getEpisode(epID) {
    // check if user is navigating to same episodeID frm review history dropdown which is already open, if yes, then do not load the page otherwise load the page
    if (epID.key !== this.episodeOID) {
      this.navigationPillsService.reviewHistoryEpisodeOID = epID.key;
      if ((this.theForm?.dirty || this.isDirty) && this.episodeOID !== 0) {
        this.closeOption();
      } else {
        this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
        const getReviewDate = epID?.text?.split('|', 2);
        let futureReviewDate = new Date(getReviewDate[0]).toLocaleDateString();
        const todayDate = new Date().toLocaleDateString();
        if (epID.icon === 'si-party-popper' && futureReviewDate > todayDate) {
          this.showNewMessage();
        } else {
          this.isAccordionExpanded = {
            detailsAccordion: true,
            seriesDetailsAccordion: true,
            PayerInfoAccordion: true,
          };
          this.symplrAccordionState = [0];
          this.edit = false;
          this.sidebarCommentService?.setCommentSidebarStatus(false);
          //after navigating from review history dropdown, check if isinquiry mode is true, then show read only popup or else navigate to general tab
          if (this.isInquiryMode) {
            this.subSink.sink = this.lockingService
              .lockCheck('MIDUR', this.encounterOID, null, 0)
              .subscribe((lockStatus) => {
                if (lockStatus.Result === 'Locked') {
                  this.showRecordIsLockedMessage(lockStatus);
                } else {
                  if (this.episodeOID === 0) {
                    this.navigationPillsService.openReviewInNewPill(
                      this.functionCode,
                      this.patientOID,
                      this.encounterOID,
                      this.navigationPillsService.reviewHistoryEpisodeOID,
                      this.theData,
                      this.messageRef,
                      false
                    );
                  } else {
                    this.navigateToRoute();
                  }
                }
              });
          } else {
            if (this.episodeOID === 0) {
              this.navigationPillsService.openReviewInNewPill(
                this.functionCode,
                this.patientOID,
                this.encounterOID,
                this.navigationPillsService.reviewHistoryEpisodeOID,
                this.theData,
                this.messageRef,
                true
              );
            } else {
              let pillkey =
                this.functionCode +
                '|' +
                this.patientOID +
                '|' +
                this.encounterOID +
                '|' +
                this.navigationPillsService.reviewHistoryEpisodeOID;

              const isSameEpisode = this.openItemsService.getItemByProp('componentKey', pillkey)?.route;

              if (isSameEpisode) {
                this.router.navigate([isSameEpisode]);
              } else {
                let openPill = this.openItemsService.isSameEncounter(
                  this.functionCode,
                  this.patientOID,
                  this.encounterOID
                )?.route;
                if (openPill && this.episodeOID === 0) {
                  this.router.navigate([openPill]);
                } else {
                  this.navigateToRoute();
                }
              }
            }
          }
        }
      }
    } else {
      this.spinner.hide();
    }
  }

  showRecordIsLockedMessage(lockStatus): void {
    this.hcmLockSubscription = this.openMessage(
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
      if (this.hcmLockSubscription) {
        this.hcmLockSubscription.unsubscribe();
        this.spinner?.hide();
      }
      if (this.messageRef.content.value === 'oaro') {
        this.spinner.show();
        if (this.episodeOID === 0) {
          this.navigationPillsService.openReviewInNewPill(
            this.functionCode,
            this.patientOID,
            this.encounterOID,
            this.navigationPillsService.reviewHistoryEpisodeOID,
            this.theData,
            this.messageRef,
            false
          );
        } else {
          this.navigateToRoute();
        }
      }
    });
  }

  navigateToRoute(discardChangesTriggered = false) {
    if (!this.theForm?.valid || this.validateMultiplUserFields()) {
      this.clearValidation();
    }
    if (this.theForm?.dirty && this.episodeOID !== 0 && !discardChangesTriggered) {
      this.closeOption();
    } else {
      this.unlockReviewHistory();
      this.retriggerUF = true;
    }
  }

  reLoadData() {
    // below 2 lines temporary fix for concurrent review entry scroll issue
    const scrollContainer = document.getElementsByClassName('scrollbar')[0];
    scrollContainer.setAttribute('style', 'overflow-y:none;');
    this.userFieldExtraKeys = [];
    this.resetSubSink.unsubscribe();
    this.episodeOID = this.navigationPillsService.reviewHistoryEpisodeOID;
    this.selectedTab = TabNames.General;
    this.setActiveTab();
    this.loadTheData();
    this.rewriteURL();
  }

  unlockReviewHistory() {
    if (this.theData?.LockID !== 0) {
      this.apiCoreService.unlockFunction({ LockID: this.theData.LockID }).subscribe(() => {
        this.reLoadData();
      });
    } else {
      this.reLoadData();
    }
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
          this.isReviewHistroyEpisode = true;
          this.saveForm();
          this.sidebarCommentService.setCommentSidebarStatus(false);
        } else if (this.saveWarningRef?.content?.value === 'Discard') {
          this.edit = false;
          this.sidebarCommentService.setCommentSidebarStatus(false);
          this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
          this.navigateToRoute(true);
        } else {
          this.episodeOID = this.navigationPillsService.reviewHistoryEpisodeOID;
          this.sidebarCommentService.setCommentSidebarStatus(false);
          this.unlockReviewHistory();
        }
        this.retriggerUF = true;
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
      this.theForm,
      this.attachModalRef,
      this.isInquiryMode,
      'Case Management',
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

  public setFormStatus(): void {
    if (this.isDirty) {
      this.theForm.markAsTouched();
      this.theForm.markAsDirty();
    } else {
      this.theForm.markAsUntouched();
      this.theForm.markAsPristine();
    }
  }
  private setFormStatusValue(status) {
    if (status === 'Complete' || status === 'Y') {
      return 'Complete';
    } else if (status === 'Pending' || status === 'N') {
      return 'Pending';
    } else {
      return 'New';
    }
  }
  public selectedTabWithInfo(event) {
    this.cmcasemanagement.setIsTabSwitched(event?.detail?.name);
  }
  // Generate Document Method
  public checkFormValidity(event: string): void {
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
      (this.sidebarEnabled && !this.theForm?.get('ReviewerComments')?.valid) ||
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
          if (status) {
            this.sidebarCommentService.setDocumentDetails({
              documentList: this.theForm.get('documentList'),
              patientOID: this.patientOID,
              encounterOID: this.encounterOID,
              formOID: null,
              documentLength: this.documentLength,
              functionCode: this.functionCodeDocumentList,
              isInquiryMode: this.isInquiryMode || this.saveBtnDisabledStatus,
              episodeOID: this.episodeOID,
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
