import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DoCheck,
  OnInit,
  ViewChild,
} from '@angular/core';
import { UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import * as moment from 'moment';
import { HCMConcurrentReview, UserFormForm } from 'projects/cm-midas-api';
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
  HCMService,
  RiskEventService,
} from 'src/cm-services/public-api';
import {
  HCMConcurrentReviewEventTabs,
  HCMConcurrentReviewSeriesFields,
  HCMConcurrentReviewStorageEntity,
} from 'src/cm-model/concurrent-review';
import { DictionaryEnum, DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { from } from 'linq-to-typescript';
import { UserFieldsComponent } from 'src/cm-core/tabcomponents/user-fields/user-fields.component';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';

@Component({
  selector: 'cm-concurrent-review',
  templateUrl: './concurrent-review.component.html',
  styleUrls: ['./concurrent-review.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HCMConcurrentReviewComponent
  extends ModuleComponent<HCMConcurrentReview, HCMConcurrentReviewStorageEntity>
  implements OnInit, DoCheck, AfterViewInit
{
  /** Flag that indicates whether PA Comments are secure (Referral tab)*/
  secureCommentsPA = false;

  /** Flag that indicates whether Reviewer comments are secure (Comments tab) */
  secureCommentsReviewer = false;

  /** Flag that indicates if we can override the Secure Comments */
  secureOverride = false;

  /** Container for the episode user fields form */
  episodeExtScreenData: UserFormForm = {};

  /** Container for the series user fields form */
  seriesExtScreenData: UserFormForm = {};

  /** Next Review Date uses an HTML placeholder attribute to display validation text */
  nextReviewDatePlaceholder = 'Next Review Date';

  /** Future Review Date is tracked on load for (potential) deleting upon save */
  futureReviewDate: string = '';

  /** deleteWarningRef is the BSModalRef for the popups related to deleting a future review */
  deleteWarningRef: BsModalRef;

  // These are being used in lieu of the usual 'child' property on the super class, because this form has two user forms.
  @ViewChild('episodeUserFieldsTab') episodeChild: UserFieldsComponent;
  @ViewChild('seriesUserFieldsTab') seriesChild: UserFieldsComponent;

  public payersDataDict: DictLookupAndLookupResults;
  public payerStatusDataDict: DictLookupAndLookupResults;
  public payersTemplate = {
    Payer: [this.emptyDictEntry],
    CertificationRequired: [''],
    Status: [this.emptyDictEntry],
    AuthorizationNo: [''],
    PolicyNo: [''],
  };

  constructor(
    authenticationService: AuthenticationService,
    patientService: PatientService,
    fb: UntypedFormBuilder,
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
    private dictionaryService: DictionaryService,
    helpService: HelpService,
    private hcmApiService: HCMService,
    private riskEventService: RiskEventService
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

    this.formName = 'ConcurrentReview';
  }

  public async ngOnInit() {
    await this.beforeOnInit();
  }

  protected getTabReferences(): { ByField; ByTab? } {
    return {
      ByField: {
        DateOfReview: HCMConcurrentReviewEventTabs.General,
        TimeOfReview: HCMConcurrentReviewEventTabs.General,
        CareDate: HCMConcurrentReviewEventTabs.General,
        ReviewedBy: HCMConcurrentReviewEventTabs.General,
        Completed: HCMConcurrentReviewEventTabs.General,
        DateOfNextReview: HCMConcurrentReviewEventTabs.General,

        DateToPA: HCMConcurrentReviewEventTabs.Referral,
        PATime: HCMConcurrentReviewEventTabs.Referral,
        DispositionDate: HCMConcurrentReviewEventTabs.Referral,
        DispositionTime: HCMConcurrentReviewEventTabs.Referral,
        PAComments: HCMConcurrentReviewEventTabs.Referral,
        ReviewerComments: HCMConcurrentReviewEventTabs.Comments,
      },
    };
  }

  protected getDataToStore(): string | HCMConcurrentReviewStorageEntity {
    this.updateModelFromForm();

    return {
      theData: this.theData,
      seriesExtScreenData: this.seriesExtScreenData,
      episodeExtScreenData: this.episodeExtScreenData,
      patient: this.patient,
    };
  }

  public async saveForm(): Promise<void> {
    this.beforeSave();
    this.getDataToStore();
    this.returnDataToConcurrentReviewsArray();

    this.theData.ConcurrentReviews[0].ReviewerComments = this.prepCommentForSave(
      this.theData.ConcurrentReviews[0].ReviewerComments
    );

    this.theData.ConcurrentReviews[0].PAComments = this.prepCommentForSave(
      this.theData.ConcurrentReviews[0].PAComments
    );

    const userFieldsValid = await this.isUserFieldsValid();

    if (this.theForm.valid && userFieldsValid) {
      // Prompt to Delete Future Review, if applicable
      const modalOptions = Utilities.getModalOptions<MessageComponent>(
        {
          title: 'Existing Future Review',
          message: 'The review of ' + this.futureReviewDate + ' will be deleted',
          icon: MessageIcon.warning,
          cancelbuttontext: 'Cancel',
          cancelstyle: 'btn-light',
          responseButtons: [{ text: 'OK', value: 'OK', class: '' }],
        },
        'message-dialog'
      );
      // Open modal only if a future review date exists and status is set to 'Pending'
      if (this.futureReviewDate !== '' && this.theForm?.get('Completed')?.value === 'Pending') {
        this.deleteWarningRef = this.modalService.show(MessageComponent, modalOptions);
        const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
          if (this.deleteWarningRef.content.formclosed) {
            finishedSubscriber.unsubscribe();
            if (this.deleteWarningRef.content.value === 'OK') {
              this.saveData();
            } else {
              //re-enable the save button
              this.saveClicked = false;
            }
          }
        });
      } else {
        this.saveData();
      }
    } else {
      this.processInvalidSave(HCMConcurrentReviewEventTabs);
    }
  }

  // Execute Save
  saveData() {
    // Update Status-dependent data prior to saving
    //  This allows form to reflect previous user-entered data in case save is not executed
    if (this.theData.ConcurrentReviews[0].Completed === 'Pending') {
      this.theData.DateOfNextReview = '';
    }
    if (this.theData.ConcurrentReviews[0].Completed === 'Complete') {
      this.theData.ConcurrentReviews[0].PendingReason = '';
    }

    this.hcmApiService
      .setHCMEntry(this.episodeOID, {
        Data: this.theData,
        EpisodeExtendedScreenData: this.episodeExtScreenData,
        SeriesExtendedScreenData: this.seriesExtScreenData,
      })
      .subscribe(
        (response) => {
          if (response?.OID !== -1) {
            this.afterSuccessfulSave();
          } else {
            this.toastr.error('Unable to save the form');
          }
        },
        (err) => this.handleError(err, 'Unable to save the form')
      );
  }
  /** Copies data back from the top level of theData to theData.ConcurrentReviews[0] */
  private returnDataToConcurrentReviewsArray() {
    for (let key in this.theData) {
      if (!(key in HCMConcurrentReviewSeriesFields)) {
        this.theData.ConcurrentReviews[0][key] = this.theData[key];
        delete this.theData[key];
      }
    }
  }

  /** Updates models from form control values */
  public updateModelFromForm(): void {
    if (this.seriesChild) {
      this.seriesExtScreenData = this.seriesChild.userFieldsData();
    }
    if (this.episodeChild) {
      this.episodeExtScreenData = this.episodeChild.userFieldsData();
    }

    const formValue = this.theForm.value;
    this.theData = { ...this.theData, ...formValue };

    this.cleanUpForm();
  }

  /** Remove blank items from array data */
  protected cleanUpForm(): void {
    this.clearEmpty(this.theData.ConcurrentReviews[0].IntensityOfService);
    this.clearEmpty(this.theData.ConcurrentReviews[0].SeverityOfIllness);
    this.clearEmpty(this.theData.Reasons);
    this.clearEmpty(this.theData.Payers);
  }

  protected getReactiveForm(): UntypedFormGroup {
    return this.fb.group({
      Files: this.fb.array([{ File: { OID: 0, Code: '', Name: '' } }]),
      // General Tab
      DateOfReview: [
        '',
        [
          this.customValidators.dateSyntaxValidator(),
          this.customValidators.noFutureDateValidator(),
          Validators.required,
        ],
      ],
      TimeOfReview: ['', this.customValidators.validateTime()],
      CareDate: [
        '',
        [
          this.customValidators.dateSyntaxValidator(),
          this.customValidators.isAfterEncounterEndDate(this.patientService),
        ],
      ],
      LevelOfCare: [this.emptyDictEntry],
      ReviewCategory: [this.emptyDictEntry],
      ReviewedBy: ['', [this.customValidators.dictionaryRequiredValidator(), Validators.required]],
      ReviewLocation: [this.emptyDictEntry],
      SeverityOfIllness: this.fb.array(
        [
          this.fb.group({
            SeverityOfIllness: this.emptyDictEntry,
          }),
        ],
        [this.customValidators.noDuplicateValidator('SeverityOfIllness')]
      ),
      IntensityOfService: this.fb.array([]),
      AdmitReview: [this.emptyDictEntry],
      Priority: [''],
      DiagnosticCategory: [this.emptyDictEntry],
      Reasons: this.fb.array([]),
      HCMDiagnosis: ['', this.customValidators.noInvalidCacheCharacters()],
      HCMProcedure: ['', this.customValidators.noInvalidCacheCharacters()],
      DRGHCM: [this.emptyDictEntry],
      LOSGeometric: [''],
      LOS: [''],
      CDIWorkingDRG: [''],
      CDIGeometricLOS: [''],
      CDIArithmeticLOS: [''],
      // Referral Tab
      DateToPA: [
        '',
        [
          this.customValidators.dateSyntaxValidator(),
          this.customValidators.notBeforeOtherDateValidator('DateOfReview', 'Review Date'),
        ],
      ],
      PATime: ['', this.customValidators.validateTime()],
      ReferralReason: [this.emptyDictEntry],
      PAPhysicianAdvisor: [this.emptyDictEntry],
      HCMDisposition: [this.emptyDictEntry],
      DispositionDate: ['', this.customValidators.notBeforeOtherDateValidator('DateToPA', 'PA Date')],
      DispositionTime: ['', this.customValidators.validateTime()],
      ElapsedTimePAToDspositn: [''],
      PAComments: ['', this.customValidators.noInvalidCacheCharacters()],
      // Comments Tab
      ReviewerComments: ['', this.customValidators.noInvalidCacheCharacters()],
      // Payers Tab
      Payers: this.fb.array([]),
      // Non-tabbed fields
      PendingReason: ['', this.customValidators.noInvalidCacheCharacters()],
      Completed: ['', Validators.required],
      DateOfNextReview: [
        '',
        [
          this.customValidators.notBeforeOtherDateValidator('DateOfReview', 'Review Date'),
          this.customValidators.noPastDateValidator(),
        ],
      ],
    });
  }

  protected async loadTheData() {
    const response = await this.hcmApiService
      .getHCMEntry(this.encounterOID, this.episodeOID, this.isInquiryMode)
      .toPromise();

    this.theData = response.Data;
    this.seriesExtScreenData = response.SeriesExtendedScreenData;
    this.episodeExtScreenData = response.EpisodeExtendedScreenData;

    // Set Future Review Date if Date Of Next Review exists on load
    this.futureReviewDate = this.theData.DateOfNextReview;

    // Flatten the concurrent reviews section into main data so the form functions
    this.theData = { ...this.theData, ...this.theData.ConcurrentReviews[0] };

    // Some Cache Stored Procedures do not return the Patient OID nor Encounter OID for new entries.
    if (!this.theData.PatientOID) {
      this.theData.PatientOID = this.patientOID;
    }
    if (!this.theData.EncounterOID) {
      this.theData.EncounterOID = this.encounterOID;
    }
    if (!this.theData.OID) {
      this.theData.OID = this.episodeOID;
    }
  }

  protected async setSecureCommentsSettings() {
    this.secureOverride = this.authenticationService.hasFunctionOrWorklistFunctionSecurity('ESCM', true, false);

    let paCommentsResponse = await this.riskEventService
      .getSecureComment('HCMCONCURRENTREVIEW_CONCURRENTREVIEWS.PACOMMENTS')
      .toPromise();
    let reviewerCommentsResponse = await this.riskEventService
      .getSecureComment('HCMCONCURRENTREVIEW_CONCURRENTREVIEWS.REVIEWERCOMMENTS')
      .toPromise();
    this.secureCommentsPA = !!paCommentsResponse?.Secured;
    this.secureCommentsReviewer = !!reviewerCommentsResponse?.Secured;
  }

  protected assignDataFromStorage(storedData: HCMConcurrentReviewStorageEntity): void {
    this.theData = storedData.theData;
    this.seriesExtScreenData = storedData.seriesExtScreenData;
    this.episodeExtScreenData = storedData.episodeExtScreenData;
    this.patient = storedData.patient;
  }

  protected onAssignedField(fromStorage?: boolean): void {
    this.assignArrayTemplate('Payers', this.payersTemplate);
    super.onAssignedField(fromStorage);
  }

  protected afterUserFieldsLoaded(fromStorage?: boolean): void {
    // If it's in storage, this has already been calculated.
    if (fromStorage) {
      return;
    }

    // Add the current date/time to the Review date/time fields if they're not yet set
    const reviewDateField = this.theForm?.get('DateOfReview');
    const reviewTimeField = this.theForm?.get('TimeOfReview');
    const now = moment.utc().local();

    if (!reviewDateField.value) {
      reviewDateField.setValue(now.format('MM/DD/YYYY'));

      // Review Date is required, so if it's empty we know the record is new.
      // We only want to override the blank time if the review was never saved.
      if (!reviewTimeField.value) {
        reviewTimeField.setValue(now.format('hh:mm A'));
      }
    }

    this.theForm.markAsPristine();
  }

  /** Loads the necessary dictionaries to populate the grid items */
  protected async loadLocalDictionaries(): Promise<void> {
    const response = await this.dictionaryService.getDictionaries([DictionaryEnum.Payer, DictionaryEnum.PayerStatus]);
    const responseLookup = from(response);

    this.payersDataDict = responseLookup
      .where((r) => r.DictNum === DictionaryEnum.Payer)
      .first() as DictLookupAndLookupResults;

    this.payerStatusDataDict = responseLookup
      .where((r) => r.DictNum === DictionaryEnum.PayerStatus)
      .first() as DictLookupAndLookupResults;
  }

  /** Handles updating Next Review Date Field to remove invalid date allowing 'placeholder' to display validation error. */
  onNextReviewDateChange(): void {
    if (this.hasError(this.theForm?.get('DateOfNextReview'))) {
      this.theForm?.get('DateOfNextReview').setValue(null);
      this.nextReviewDatePlaceholder = 'Must Be Future Date';
    } else {
      this.nextReviewDatePlaceholder = 'Next Review Date';
    }
  }

  /** Overriding the DoCheck function as I need to validate the separate user fields tabs
   * TODO: the way this is implemented runs unnecessary code on the this.child (in super.ngDoCheck()).
   * Should probably do some refactoring.
   */
  ngDoCheck(): void {
    super.ngDoCheck();

    if (this.seriesChild) {
      if (
        this.seriesChild.theForm.dirty &&
        !this.seriesChild.isLoading &&
        !(this.openItemsService.getItemProp(this.footerItemIndex, 'isDirty') as boolean)
      ) {
        this.openItemsService.setItemIsDirty(this.footerItemIndex, true);
      }
    }

    if (this.episodeChild) {
      if (
        this.episodeChild.theForm.dirty &&
        !this.episodeChild.isLoading &&
        !(this.openItemsService.getItemProp(this.footerItemIndex, 'isDirty') as boolean)
      ) {
        this.openItemsService.setItemIsDirty(this.footerItemIndex, true);
      }
    }
  }

  // TODO: This should probably mostly be refactored with the method in the superclass...
  // Overriding for now, because this needs to handle both user fields.
  /** ngAfterViewInit - Last initialization lifecycle method. Sets the status of the form */
  ngAfterViewInit(theForm?: UntypedFormGroup, theData?: HCMConcurrentReview) {
    //used setInterval as ViewChild was returing null for some cases
    if (this.submittedInvalid && this.rulesService) {
      const childInterval = setInterval(() => {
        if (this.seriesChild) {
          clearInterval(childInterval);
          //incase of Invalid Save of entry form and re-navigate back from PE run the rules for user fields
          this.rulesService.setValidationDisplayStatus(true);
          this.seriesChild.processOnSaveRules();
        }
        if (this.episodeChild) {
          clearInterval(childInterval);
          //incase of Invalid Save of entry form and re-navigate back from PE run the rules for user fields
          this.rulesService.setValidationDisplayStatus(true);
          this.episodeChild.processOnSaveRules();
        }
      }, 50);
    }
    // If isDirty is set, a user had edited this form, navigated away with a pill click and navigated back with a pill click.
    // isDirty is set in the session data storage to track the status of the form when the user left it, in order to restore it.
    this.setFormStatus();
    this.selectTab(0);
    this.cd.detectChanges();
    if (theForm) {
      this.theForm = theForm;
    }
    if (theData) {
      this.theData = theData;
    }

    // theForm/theDate overload is pending a refactor.
    if (this.openItemsService.loadAction === 'C' || this.authenticationService.loggingOut) {
      if (this.authenticationService.loggingOut) {
        this.functionCode = null;
      }
      this.cancelForm(this.theForm, this.theData, this.accessLog);
    }
  }

  /** Setups app var on change watch */
  appVarOnChange(change, appVar) {
    const appVarID = this.appVarLinkingData[appVar];
    if (appVarID && this.seriesChild) {
      this.seriesChild.updateAppVarData(appVarID, change);
    }
    if (appVarID && this.episodeChild) {
      this.episodeChild.updateAppVarData(appVarID, change);
    }
  }

  /** Checks whether the user fields tabs have valid entries */
  protected async isUserFieldsValid() {
    const episodeUserFieldRulesPassed = await this.seriesChild?.processOnSaveRules();
    const seriesUserFieldRulesPassed = await this.episodeChild?.processOnSaveRules();

    return !(this.child && (!this.child.theForm?.valid || !episodeUserFieldRulesPassed || !seriesUserFieldRulesPassed));
  }

  /** Count the number of files at the type-level
   * @param item is the item which contains the Files form array to be counted.
   * @returns the number of files
   */
  public CountFiles(): number {
    const f = new Filefunctions();
    return this.theForm ? f.CountFiles(this.theForm) : 0;
  }

  /** Handle click on paperclip-button (Attach File) */
  public AttachFiles(): void {
    const f = new Filefunctions();
    f.AttachFile(this.theForm, this.attachModalRef, this.isInquiryMode, 'HCM Concurrent Review', this.modalService);
  }
}
