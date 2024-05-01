/* eslint-disable @typescript-eslint/no-unused-vars */
import {
  AfterViewInit,
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectorRef,
  Component,
  DoCheck,
  OnDestroy,
  OnInit,
  ViewChild,
  ViewEncapsulation,
} from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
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
  LockingService,
  OpenitemsService,
  PatientService,
  closePillEventData,
} from 'src/cm-services/public-api';
import {
  DictFilter,
  Dictionary,
  HCMConcurrentReview,
  HCMConcurrentReviewConcurrentReviews,
  HCMConcurrentReviewHCMExtendedScreen,
  HCMService,
  MidasFunctions,
  UserFormForm,
} from 'projects/cm-midas-api';
import { HCMConcurrentReviewEventTabs, HCMConcurrentReviewStorageEntity } from 'src/cm-model/concurrent-review';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { EMPTY, filter, mergeMap, tap } from 'rxjs';
import { CommentsObj } from 'src/cm-model/sidebarComments';
import { CommonModule, UpperCasePipe } from '@angular/common';
import { isIOSDevice } from 'src/cm-core/classes/utilities';
import { UserFieldsComponent } from 'src/cm-core/tabcomponents/user-fields/user-fields.component';
import { FooterComponent } from '../footer/footer.component';
import { HeaderComponent } from '../header/header.component';
import { GeneralTabComponent } from '../general-tab/general-tab.component';
import { ConcurrentReferralComponent } from '../concurrent-referral/concurrent-referral.component';
import { StatusComponent } from '../details/status/status.component';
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
    UpperCasePipe,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './concurrent-review-entry.component.html',
  styleUrls: ['./concurrent-review-entry.component.scss']
})
export class ConcurrentReviewEntryComponent
  extends ModuleComponent<HCMConcurrentReview, HCMConcurrentReviewStorageEntity>
  implements OnInit, OnDestroy
{
  /** Container for the episode user fields form */
  public episodeExtScreenData: UserFormForm = {};

  /** Container for the series user fields form */
  public seriesExtScreenData: UserFormForm = {};

  // These are being used in lieu of the usual 'child' property on the super class, because this form has two user forms.
  @ViewChild('episodeUserFieldsTab') episodeChild: UserFieldsComponent;
  @ViewChild('seriesUserFieldsTab') seriesChild: UserFieldsComponent;

  public isAccordionExpanded = {
    detailsAccordion: true,
    seriesDetailsAccordion: true,
    PayerInfoAccordion: false,
  };
  public isTabDevice: boolean;
  public status: string = 'New';
  public multiSelectData = {
    SeverityOfIllness: [],
    IntensityOfService: [],
  };

  public sidebarEnabled: boolean = false;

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
    private hcmApiService: HCMService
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
      helpService
    );

    this.formName = 'Concurrent Review';
    this.isTabDevice = isIOSDevice();
  }

  public ngOnInit() {
    this.beforeOnInit();

    if (!this.patient && this.patientOID !== 0) {
      this.patientService.clearPatient();
      this.getPatientFromDB();
    }
    if (this.episodeOID !== 0 && !this.theData) {
      this.getHCMData();
    }

    this.registerForSidebarComments();
  }

  protected loadTheData() {
    this.subSink.sink = this.hcmApiService
      ?.getHCMEntry(this.encounterOID, this.episodeOID, this.isInquiryMode)
      .subscribe((response) => {
        this.theData = response?.Data;
        this.seriesExtScreenData = response?.SeriesExtendedScreenData;
        this.episodeExtScreenData = response?.EpisodeExtendedScreenData;

        // Flatten the concurrent reviews section into main data so the form functions
        this.theData = { ...this.theData, ...this.theData?.ConcurrentReviews[0] };

        // Some Cache Stored Procedures do not return the Patient OID nor Encounter OID for new entries.
        if (!this.theData?.PatientOID) {
          this.theData.PatientOID = this.patientOID;
        }
        if (!this.theData?.EncounterOID) {
          this.theData.EncounterOID = this.encounterOID;
        }
        if (!this.theData?.OID) {
          this.theData.OID = this.episodeOID;
        }
      });
  }

  /** Get patient from Database
   * @return Observable pointing to the patient demo from the database.
   */
  private getPatientFromDB() {
    return this.patientService?.getPatDemo(Number(this.patientOID), Number(this.encounterOID)).subscribe(
      (response) => {
        this.patient = response;
        this.patientService?.setPatient(this.patient);
        let patName = '';
        let encStartDate = '';
        let encType = '';
        if (this.patient?.Info) {
          if (this.patient?.Info?.Name) {
            patName += this.patient?.Info?.Name?.replace(',', ', ');
          }
          encStartDate = this.patient?.Info?.EncStartDate ? this.patient?.Info?.EncStartDate : '';
          encType = this.patient?.Info?.EncType ? this.patient?.Info?.EncType : '';
        }
        this.updateMyFooter({ description: patName, descriptionMod: encStartDate, descriptionType: encType });
      },
      (err) => this.handleCriticalError('load', err)
    );
  }

  /**Accordion toggle Expand/Collapse Button */
  protected toggleExpandCollapseBtn(accordionName: string): void {
    this.isAccordionExpanded[accordionName] = !this.isAccordionExpanded[accordionName];
  }

  public initializePageTracking(parameters): void {
    this.isLoading = true;

    let componentKey =
      parameters?.FunctionCode +
      '|' +
      parameters?.PatientOID +
      '|' +
      parameters?.EncounterOID +
      '|' +
      Number(parameters?.EpisodeOID);

    if (parameters?.EncounterTypeDefaultOID) {
      componentKey += '|' + parameters?.EncounterTypeDefaultOID;
    }
    const route = '/casemanagement/concurrentreview/' + componentKey?.split('|').join('/');
    const pillParams = { Name: 'Concurent Review - Entry', Description: '', Route: route, componentKey };
    this.getOrInitializePill(pillParams);

    this.functionCode = parameters?.FunctionCode;
    this.encounterOID = parseInt(parameters?.EncounterOID);
    this.patientOID = parameters?.PatientOID;
    this.episodeOID = Number(parameters?.EpisodeOID);

    this.updateMyFooter({
      componentKey: this.functionCode + '|' + this.patientOID + '|' + this.encounterOID,
    });

    this.subSink.sink = this.openItemsService?.pillCloseEvent?.subscribe((event: closePillEventData) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm(this.theForm, this.theData, this.accessLog, event.closeDirtyForm);
      }
    });
    const fromStorage = this.getOrInitializePill(pillParams);
    if (fromStorage) {
      this.setDataFromStore();
    }
  }

  private setDataFromStore() {
    const storedData = this.getStoredData();
    if (storedData) {
      this.patient = storedData?.patient;
      this.patientOID = storedData?.patientOID;
      this.patientService?.setPatient(this.patient);
      this.theData = storedData?.theData;
      let localReference;
      localReference = structuredClone(this.theData);

      this.assignFields(true);
      this.multiSelectData.IntensityOfService = localReference?.IntensityOfService;
      this.multiSelectData.SeverityOfIllness = localReference?.SeverityOfIllness;
    }
  }

  protected getDataToStore(): string | HCMConcurrentReviewStorageEntity {
    this.updateModelFromForm();
    return {
      theData: this.theData,
      patient: this.patient,
      patientOID: this.patientOID,
    };
  }

  public saveForm() {}

  protected cleanUpForm(): void {}

  protected getTabReferences(): { ByField; ByTab? } {
    return {
      ByField: {
        DateOfReview: HCMConcurrentReviewEventTabs?.General,
        TimeOfReview: HCMConcurrentReviewEventTabs?.General,
        CareDate: HCMConcurrentReviewEventTabs?.General,
        ReviewedBy: HCMConcurrentReviewEventTabs?.General,
        Completed: HCMConcurrentReviewEventTabs?.General,
        DateOfNextReview: HCMConcurrentReviewEventTabs?.General,

        DateToPA: HCMConcurrentReviewEventTabs?.Referral,
        PATime: HCMConcurrentReviewEventTabs?.Referral,
        DispositionDate: HCMConcurrentReviewEventTabs?.Referral,
        DispositionTime: HCMConcurrentReviewEventTabs?.Referral,
        PAComments: HCMConcurrentReviewEventTabs?.Referral,
        ReviewerComments: HCMConcurrentReviewEventTabs?.Comments,
      },
    };
  }

  protected getReactiveForm(): FormGroup {
    return this.fb.group({
      // General Tab
      DateOfReview: [
        '',
        [
          this.customValidators?.dateSyntaxValidator(),
          this.customValidators?.noFutureDateValidator(),
          Validators.required,
        ],
      ],
      TimeOfReview: ['', [this.customValidators?.validateTime(), Validators.required]],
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
      IntensityOfService: this.fb.array([]),
      //Series Details - General
      AdmitReview: [this.emptyDictEntry],
      Priority: [''],
      DiagnosticCategory: [this.emptyDictEntry],
      Reasons: this.fb.array([]),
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
      ConcurrentReviews: this.fb.group({
        //Referral Tab
        DateToPA: ['', [this.customValidators?.dateSyntaxValidator(), this.customValidators?.noFutureDateValidator()]],
        PATime: ['', this.customValidators?.validateTime()],
        ReferralReason: [this.emptyDictEntry],
        PAPhysicianAdvisor: [this.emptyDictEntry],
        HCMDisposition: [this.emptyDictEntry],
        DispositionDate: [
          '',
          [this.customValidators?.dateSyntaxValidator(), this.customValidators?.noFutureDateValidator()],
        ],
        DispositionTime: ['', this.customValidators?.validateTime()],
        ElapsedTimePAToDspositn: ['', this.customValidators?.validateTime()],
        PAComments: [''],
      }),
      // Comments Tab
      ReviewerComments: ['', this.customValidators?.noInvalidCacheCharacters()],
      // Referral Tab
      DateToPA: [
        '',
        [
          this.customValidators?.dateSyntaxValidator(),
          this.customValidators?.notBeforeOtherDateValidator('DateOfReview', 'Date Of Review'),
          this.customValidators?.notAfterOtherDateValidator('DispositionDate', 'Disposition Date'),
        ],
      ],
      PATime: ['', this.customValidators?.validateTime()],
      ReferralReason: [this.emptyDictEntry],
      PAPhysicianAdvisor: [this.emptyDictEntry],
      HCMDisposition: [this.emptyDictEntry],
      DispositionDate: [
        '',
        [
          this.customValidators?.dateSyntaxValidator(),
          this.customValidators?.notBeforeOtherDateValidator('DateOfReview', 'Date Of Review'),
        ],
      ],
      DispositionTime: ['', this.customValidators?.validateTime()],
      ElapsedTimePAToDspositn: ['', this.customValidators?.validateTime()],
      PAComments: [''],
    });
  }

  toggleCommentSidebar() {
    this.sidebarCommentService.setCommentSidebarStatus(!this.sidebarEnabled);
  }
  /**
   * This method is used to fetch HCM data from back-end
   */
  protected getHCMData() {
    this.subSink.sink = this.hcmApiService
      ?.getHCMEntry(this.encounterOID, this.episodeOID, this.isInquiryMode)
      .subscribe((response: HCMConcurrentReviewHCMExtendedScreen) => {
        this.theData = response?.Data;
        this.status = this.theData?.ConcurrentReviews[0]?.Completed
          ? this.theData?.ConcurrentReviews[0]?.Completed
          : 'New';
        this.theData = { ...this.theData, ...this.theData?.ConcurrentReviews[0] };
        this.multiSelectData.IntensityOfService = this.theData?.ConcurrentReviews[0]?.IntensityOfService;
        this.multiSelectData.SeverityOfIllness = this.theData?.ConcurrentReviews[0]?.SeverityOfIllness;
        this.assignFields(false);
      });
  }

  public updateModelFromForm(): void {
    if (this.seriesChild) {
      this.seriesExtScreenData = this.seriesChild?.userFieldsData();
    }
    if (this.episodeChild) {
      this.episodeExtScreenData = this.episodeChild?.userFieldsData();
    }
    const formValue = this.theForm.value;
    this.theData = { ...this.theData, ...formValue };
  }

  public registerForSidebarComments() {
    this.subSink.sink = this.sidebarCommentService.getCommentSidebarStatus().pipe(
      mergeMap((status: boolean) => {
        this.sidebarEnabled = status;
        if (this.sidebarEnabled) {
          this.sidebarCommentService.setCommentDetails({
            showTemplateSelection: true,
            isSecure: true,
            templateOrigin: Dictionary?.HCMCommentsTemplates531,
            filterTemplates: DictFilter?.HCMCommentTemplate,
            templateFunction: 'HCMConcurrentReview',
            commentsData: this.theForm?.get('ReviewerComments').value,
            overrideSecure: true,
            id: 'concurrentSidebarComment',
            inSidebar: true
          });
          return EMPTY;
        } else {return this.sidebarCommentService.getCommentDetails()}
      }),
      filter((commentsData: CommentsObj | string) => typeof(commentsData) === 'string'),
      tap((commentsData: string) => {
        this.theForm?.get('ReviewerComments').patchValue(commentsData);
        this.theForm?.updateValueAndValidity();
      })
    ).subscribe();
  }

  ngOnDestroy(): void {
    this.sidebarCommentService.setCommentSidebarStatus(false);
    super.ngOnDestroy();
  }
}
