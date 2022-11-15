import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { MemberRelations, RegistrationService } from 'projects/cm-midas-api';
import { from } from 'linq-to-typescript';
import { DictionaryEnum, DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { MemberRelationsStorageEntity, MemberRelationsTabs } from 'src/cm-model/patient-registration';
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
  RiskEventService,
} from 'src/cm-services/public-api';

@Component({
  selector: 'cm-member-relation',
  templateUrl: './member-relation.component.html',
  styleUrls: ['./member-relation.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MemberRelationsComponent
  extends ModuleComponent<MemberRelations, MemberRelationsStorageEntity>
  implements OnInit
{
  /** duplicateEventNo is true if the current EventNo is a duplicate. */
  duplicateEventNo: boolean = false;
  public refDeptDataDict: DictLookupAndLookupResults;
  public refAgencyDataDict: DictLookupAndLookupResults;
  public refProvDataDict: DictLookupAndLookupResults;
  public referralDispostionDataDict: DictLookupAndLookupResults;
  public agenReferralDispostionDataDict: DictLookupAndLookupResults;
  public providerReferralDispostionDataDict: DictLookupAndLookupResults;

  secureReason: boolean;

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
    private registrationApiService: RegistrationService,
    private riskEventService: RiskEventService,
    helpService: HelpService,
    private dictionaryService: DictionaryService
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
      CMFunctionsTree.MemberRelations,
      helpService
    );

    this.formName = 'MemberRel';
  }

  public async ngOnInit() {
    await this.beforeOnInit();
  }

  public async saveForm() {
    this.updateModelFromForm();
    this.beforeSave();

    this.theData.Comments = this.prepCommentForSave(this.theData.Comments);
    let userFieldsValid = await this.isUserFieldsValid();

    if (this.theForm.valid && userFieldsValid) {
      this.registrationApiService
        .setMemberRelations({ Data: this.theData, ExtScreenData: this.extScreenData })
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
      this.processInvalidSave(MemberRelationsTabs);
    }
  }

  protected onAssignedField(fromStorage?: boolean): void {
    super.onAssignedField(fromStorage);
  }

  protected cleanUpForm(): void {
    this.clearEmpty(this.theData.AgencyReferrals);
    this.clearEmpty(this.theData.DepartmentReferrals);
    this.clearEmpty(this.theData.ProviderReferrals);
    this.clearEmpty(this.theData.AttributionProviders);
    this.clearEmpty(this.theData.AttributionDepartments);
    this.clearEmpty(this.theData.AttributionAgencies);
  }

  protected getTabReferences(): { ByField } {
    return {
      ByField: {
        DateReceived: MemberRelationsTabs.General,
        DateOfEvent: MemberRelationsTabs.General,
        EventNo: MemberRelationsTabs.General,
        Status: MemberRelationsTabs.General,
        EventTime: MemberRelationsTabs.General,
        AgencyReferrals: MemberRelationsTabs.AgencyReferrals,
        AttributionDepartments: MemberRelationsTabs.Attribution,
        AttributionProviders: MemberRelationsTabs.Attribution,
        AttributionAgencies: MemberRelationsTabs.Attribution,
        RefAgency: MemberRelationsTabs.AgencyReferrals,
        RefAgencyPerson: MemberRelationsTabs.AgencyReferrals,
        RefAgencyDate: MemberRelationsTabs.AgencyReferrals,
        RefAgencyDateResponseExpected: MemberRelationsTabs.AgencyReferrals,
        RefAgencyDateResponseReceived: MemberRelationsTabs.AgencyReferrals,
        RefAgencyComments: MemberRelationsTabs.AgencyReferrals,
        RefAgencyReason: MemberRelationsTabs.AgencyReferrals,
        RefAgencyDateReferred: MemberRelationsTabs.AgencyReferrals,
        RefAgencyAction: MemberRelationsTabs.AgencyReferrals,

        RefDepartment: MemberRelationsTabs.DepartmentReferrals,
        RefDeptPerson: MemberRelationsTabs.DepartmentReferrals,
        RefDepartmentDate: MemberRelationsTabs.DepartmentReferrals,
        RefDeptDateResponseExpected: MemberRelationsTabs.DepartmentReferrals,
        RefDeptDateResponseReceived: MemberRelationsTabs.DepartmentReferrals,
        RefDeptComments: MemberRelationsTabs.DepartmentReferrals,
        RefDeptReason: MemberRelationsTabs.DepartmentReferrals,
        RefDeptDateReferred: MemberRelationsTabs.DepartmentReferrals,
        RefDeptAction: MemberRelationsTabs.AgencyReferrals,

        RefProvider: MemberRelationsTabs.ProviderReferrals,
        RefProvPerson: MemberRelationsTabs.ProviderReferrals,
        RefProvDate: MemberRelationsTabs.ProviderReferrals,
        RefProvDateResponseExpected: MemberRelationsTabs.ProviderReferrals,
        RefProvDateResponseReceived: MemberRelationsTabs.ProviderReferrals,
        RefProvComments: MemberRelationsTabs.ProviderReferrals,
        RefProvReason: MemberRelationsTabs.ProviderReferrals,
        RefProvDateReferred: MemberRelationsTabs.ProviderReferrals,
        RefProvAction: MemberRelationsTabs.ProviderReferrals,
      },
    };
  }

  protected getDataToStore(): MemberRelationsStorageEntity {
    this.updateModelFromForm();

    return {
      theData: this.theData,
      extScreenData: this.extScreenData,
      patient: this.patient,
    };
  }

  protected getReactiveForm(): UntypedFormGroup {
    return this.fb.group({
      DateReceived: [
        '',
        [
          Validators.required,
          this.customValidators.dateSyntaxValidator(),
          this.customValidators.notAfterOtherDateValidator('DateReceived', 'Date Received'),
        ],
      ],
      PCPNotified: null,
      DateOfEvent: [
        '',
        [
          this.customValidators.dateSyntaxValidator(),
          this.customValidators.notBeforeOtherDateValidator('DateOfEvent', 'Date Of Event'),
        ],
      ],
      TimeOfEvent: ['', this.customValidators.validateTime()],
      Liability: null,
      EventNo: [
        '',
        {
          validators: [
            Validators.required,
            this.customValidators.noInvalidCacheCharacters(),
            this.eventNumberDuplicate(),
          ],
          updateOn: 'blur',
        },
      ],
      Status: [this.emptyDictEntry],
      InfoSource: [this.emptyDictEntry],
      PrimaryCareProvider: [this.emptyDictEntry],
      Acuity: ['', this.customValidators.nonNegativeNumeric()],
      EventTypes: this.fb.array(
        [
          this.fb.group({
            EventType: this.emptyDictEntry,
          }),
        ],
        [this.customValidators.noDuplicateValidator('EventType')]
      ),

      Comments: ['', this.customValidators.noInvalidCacheCharacters()],
      DepartmentReferrals: this.fb.array([
        this.fb.group({
          RefDepartment: [this.fb.array([]), this.customValidators.noDuplicateValidator('RefDepartment')],
          RefDeptPerson: ['', this.customValidators.noInvalidCacheCharacters()],
          RefDeptComments: ['', this.customValidators.noInvalidCacheCharacters()],
          RefDeptDateReferred: ['', [this.customValidators.dateSyntaxValidator()]],
          RefDeptDateResponseExpected: ['', [this.customValidators.dateSyntaxValidator()]],
          RefDeptDateResponseReceived: ['', [this.customValidators.dateSyntaxValidator()]],
          RefDeptDisposition: this.emptyDictEntry,

          RefDeptReason: ['', this.customValidators.noInvalidCacheCharacters()],
          RefDeptAction: ['', this.customValidators.noInvalidCacheCharacters()],
        }),
      ]),

      ProviderReferrals: this.fb.array([
        this.fb.group({
          RefProvComments: ['', this.customValidators.noInvalidCacheCharacters()],
          RefProvDateReferred: ['', [this.customValidators.dateSyntaxValidator()]],
          RefProvDateResponseExpected: ['', [this.customValidators.dateSyntaxValidator()]],
          RefProvDateResponseReceived: ['', [this.customValidators.dateSyntaxValidator()]],
          RefProvDisposition: { OID: 0, Name: '', Code: '' },
          RefProvPerson: ['', this.customValidators.noInvalidCacheCharacters()],
          RefProvReason: ['', this.customValidators.noInvalidCacheCharacters()],
          RefProvider: { OID: 0, Name: '', Code: '' },
          RefProvAction: ['', this.customValidators.noInvalidCacheCharacters()],
        }),
      ]),

      AgencyReferrals: this.fb.array([
        this.fb.group({
          RefAgencyComments: ['', this.customValidators.noInvalidCacheCharacters()],
          RefAgencyDateReferred: ['', [this.customValidators.dateSyntaxValidator()]],
          RefAgencyDateResponseExpected: ['', [this.customValidators.dateSyntaxValidator()]],
          RefAgencyDateResponseReceived: ['', [this.customValidators.dateSyntaxValidator()]],
          RefAgencyDisposition: { OID: 0, Name: '', Code: '' },
          RefAgencyPerson: ['', this.customValidators.noInvalidCacheCharacters()],
          RefAgencyReason: ['', this.customValidators.noInvalidCacheCharacters()],
          RefAgency: { OID: 0, Name: '', Code: '' },
          RefAgencyAction: ['', this.customValidators.noInvalidCacheCharacters()],
        }),
      ]),

      PatientOID: [''],
      EpisodeOID: [''],
    });
  }

  protected async setSecureCommentsSettings() {
    this.secureOverride = this.authenticationService.hasFunctionOrWorklistFunctionSecurity('ESCM', true, false);

    let response = await this.riskEventService.getSecureComment('MEMBERRELATIONS.COMMENTS').toPromise();
    this.secureComments = !!response?.Secured;
    this.secureReason = !!response?.Secured;
  }

  protected async loadTheData() {
    let response = await this.registrationApiService
      .getMemberRelations(this.patientOID, this.episodeOID, this.isInquiryMode)
      .toPromise();
    this.theData = response.Data;

    if (!this.theData.PatientOID) {
      this.theData.PatientOID = this.patientOID;
    }

    this.extScreenData = response.ExtScreenData;
  }

  protected assignDataFromStorage(storedData: MemberRelationsStorageEntity): void {
    this.theData = storedData.theData;
    this.extScreenData = storedData.extScreenData;
    this.patient = storedData.patient;
  }

  protected async loadLocalDictionaries(): Promise<void> {
    // eslint-disable-next-line @typescript-eslint/await-thenable
    let response = await this.dictionaryService.getDictionaries([
      DictionaryEnum.MemRelDisposition,
      DictionaryEnum.MemRelDepartment,
      DictionaryEnum.Agency,
      DictionaryEnum.Providers,
    ]);

    const responseLookup = from(response);
    this.refDeptDataDict = responseLookup
      .where((r) => r.DictNum === DictionaryEnum.MemRelDepartment)
      .first() as DictLookupAndLookupResults;
    this.referralDispostionDataDict = responseLookup
      .where((r) => r.DictNum === DictionaryEnum.MemRelDisposition)
      .first() as DictLookupAndLookupResults;
    this.refAgencyDataDict = responseLookup
      .where((r) => r.DictNum === DictionaryEnum.Agency)
      .first() as DictLookupAndLookupResults;
    this.refProvDataDict = responseLookup
      .where((r) => r.DictNum === DictionaryEnum.Providers)
      .first() as DictLookupAndLookupResults;
  }

  /** isEventNumberDuplicated is a sync call that will update the duplicateEventNo asynchronously.  */
  public isEventNumberDuplicated(): void {
    if (this.theForm.get('EventNo').value) {
      if (this.theForm.get('EventNo').value.length > 0) {
        this.registrationApiService
          .isMemberRelationIncidentUnique(this.theForm.get('OID').value, this.theForm.get('EventNo').value)
          .subscribe((res) => {
            // JT 2020-03-13 only update the control if something changed on its status.
            this.duplicateEventNo = !res;
            this.theForm.get('EventNo').updateValueAndValidity();
          });
      }
    }
  }

  /** eventNumberDuplicated is a validator function that will check against the local status flag for the duplicate EventNumber */
  eventNumberDuplicate() {
    return (): { [key: string]: string } | null => {
      return this.duplicateEventNo ? { duplicateeventno: 'Event number already assigned.' } : null;
    };
  }
}
