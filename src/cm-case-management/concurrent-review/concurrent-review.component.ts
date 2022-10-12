import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { HCMConcurrentReview } from 'projects/cm-midas-api';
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
} from 'src/cm-services/public-api';
import { HCMConcurrentReviewEventTabs, HCMConcurrentReviewStorageEntity } from 'src/cm-model/concurrent-review';
import { DictionaryEnum, DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { from } from 'linq-to-typescript';
import * as moment from 'moment';

@Component({
  selector: 'cm-concurrent-review',
  templateUrl: './concurrent-review.component.html',
  styleUrls: ['./concurrent-review.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HCMConcurrentReviewComponent
  extends ModuleComponent<HCMConcurrentReview, HCMConcurrentReviewStorageEntity>
  implements OnInit
{
  /** Flag that indicates whether Comments are secure */
  secureComments = false;
  /** Flag that indicates if we can override the Secure Comments */
  secureOverride = false;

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
    private dictionaryService: DictionaryService,
    helpService: HelpService,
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

    this.formName = 'ConcurrentReview';
  }

  public async ngOnInit() {
    await this.beforeOnInit();
  }

  protected getTabReferences(): { ByField: any; ByTab?: any } {
    return {
      ByField: {
        General: HCMConcurrentReviewEventTabs.General,
        Payer: HCMConcurrentReviewEventTabs.Payers,
        Referral: HCMConcurrentReviewEventTabs.Referral,
      },
    };
  }

  protected getDataToStore(): string | HCMConcurrentReviewStorageEntity {
    this.updateModelFromForm();

    return {
      theData: this.theData,
      extScreenData: this.extScreenData,
    };
  }

  public async saveForm(): Promise<void> {
    this.beforeSave();
    this.getDataToStore();

    // We need to copy back the data that belongs in the Concurrent Reviews array
    if (this.theData?.ConcurrentReviews) {
      for (var key in this.theData?.ConcurrentReviews[0]) {
        this.theData.ConcurrentReviews[0][key] = this.theData[key];
        delete this.theData[key];
      }
    }

    this.theData.ConcurrentReviews[0].ReviewerComments = this.prepCommentForSave(
      this.theData.ConcurrentReviews[0].ReviewerComments
    );

    this.theData.ConcurrentReviews[0].PAComments = this.prepCommentForSave(
      this.theData.ConcurrentReviews[0].PAComments
    );

    let userFieldsValid = await this.isUserFieldsValid();

    if (this.theForm.valid && userFieldsValid) {
      this.hcmApiService
        .setHCMEntry(this.episodeOID, { Data: this.theData, ExtScreenData: this.extScreenData })
        .subscribe(
          (response) => {
            if (response !== -1) {
              this.afterSuccessfulSave();
            } else {
              this.toastr.error('Unable to save the form');
            }
          },
          (err) => this.handleError(err, 'Unable to save the form')
        );
    } else {
      this.processInvalidSave(HCMConcurrentReviewEventTabs);
    }
  }

  protected cleanUpForm(): void {
    this.clearEmpty(this.theData.ConcurrentReviews);
  }

  onCompletedStatusChange(): void {
    let status = this.theForm?.get('Completed')?.value;
    if (!status) {
      return;
    }

    let pendingReasonField = this.theForm?.get('PendingReason');
    let dateOfNextReviewField = this.theForm?.get('DateOfNextReview');

    if (status === 'Complete') {
      pendingReasonField?.setValue('');
    } else if (status === 'Pending') {
      dateOfNextReviewField?.setValue('');
    }
  }

  protected getReactiveForm(): FormGroup {
    return this.fb.group({
      // General Tab
      DateOfReview: [
        '',
        [
          this.customValidators.dateSyntaxValidator(),
          this.customValidators.noFutureDateValidator(),
          Validators.required,
        ],
      ],
      TimeOfReview: ['', [Validators.required, this.customValidators.validateTime()]],
      CareDate: ['', this.customValidators.dateSyntaxValidator()],
      ReviewedBy: ['', this.customValidators.dictionaryRequiredValidator()],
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
      HCMDiagnosis: [''],
      HCMProcedure: [''],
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
      PendingReason: [''], // Needs to be required if Completed field is set to "Pending"
      Completed: ['', this.customValidators.dictionaryRequiredValidator()],
      DateOfNextReview: ['', this.customValidators.notBeforeOtherDateValidator('DateOfReview', 'Review Date')], // TODO: Doesn't seem to be a "must be after today" validator?
    });
  }

  // protected async setSecureCommentsSettings() {
  //   this.secureOverride = this.authenticationService.hasFunctionOrWorklistFunctionSecurity('ESCM', true, false);

  //   let response = await this.riskEventService.getSecureComment('MICROBIOLOGY.COMMENTS').toPromise();
  //   this.secureComments = !!response?.Secured;
  // }

  protected async loadTheData() {
    let response = await this.hcmApiService
      .getHCMEntry(this.encounterOID, this.episodeOID, this.isInquiryMode)
      .toPromise();

    this.theData = response.Data;
    this.extScreenData = response.ExtScreenData;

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

  protected assignDataFromStorage(storedData: HCMConcurrentReviewStorageEntity): void {
    this.theData = storedData.theData;
    this.extScreenData = storedData.extScreenData;
  }

  protected onAssignedField(fromStorage?: boolean): void {
    // Episode-specific data is stored in the ConcurrentReviews array's first item,
    // while Encounter-specific data is at the top level of theData. Flattening the items into one model.
    for (var key in this.theData?.ConcurrentReviews[0]) {
      let value = this.theData?.ConcurrentReviews[0][key];
      this.theForm?.get(key)?.patchValue(value);
    }

    this.assignArrayTemplate('Payers', this.payersTemplate);

    super.onAssignedField(fromStorage);
  }

  protected afterUserFieldsLoaded(fromStorage?: boolean): void {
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
  }

  protected async loadLocalDictionaries(): Promise<void> {
    let response = await this.dictionaryService.getDictionaries([DictionaryEnum.Payer, DictionaryEnum.PayerStatus]);

    const responseLookup = from(response);

    this.payersDataDict = responseLookup
      .where((r) => r.DictNum === DictionaryEnum.Payer)
      .first() as DictLookupAndLookupResults;

    this.payerStatusDataDict = responseLookup
      .where((r) => r.DictNum === DictionaryEnum.PayerStatus)
      .first() as DictLookupAndLookupResults;
  }
}
