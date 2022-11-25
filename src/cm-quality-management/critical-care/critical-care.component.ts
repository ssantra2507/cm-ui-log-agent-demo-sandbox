import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { from } from 'linq-to-typescript';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { CriticalCare, QMService } from 'projects/cm-midas-api';
import { DictionaryEnum, DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { CriticalCareStorageEntity, CriticalCareTabs } from 'src/cm-model/public-api';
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

import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';

@Component({
  selector: 'cm-critical-care',
  templateUrl: './critical-care.component.html',
  styleUrls: ['./critical-care.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CriticalCareComponent extends ModuleComponent<CriticalCare, CriticalCareStorageEntity> implements OnInit {
  public monitorsDataDict: DictLookupAndLookupResults;
  public monitorsTemplate = {
    Monitor: [this.emptyDictEntry, this.customValidators.conditionallyRequired(null, 'Monitor')],
    MonitorStartDate: [
      '',
      [
        this.customValidators.conditionallyRequired(null, 'Start Date'),
        this.customValidators.dateSyntaxValidator('Start Date'),
        this.customValidators.notAfterOtherDateValidator('MonitorEndDate', 'End Date', 'Start Date'),
      ],
    ],
    MonitorEndDate: [
      '',
      [
        this.customValidators.dateSyntaxValidator('End Date'),
        this.customValidators.notBeforeOtherDateValidator('MonitorStartDate', 'Start Date', 'End Date'),
      ],
    ],
    MonitorTotalDays: [''],
  };
  public supportsDataDict: DictLookupAndLookupResults;
  public supportsTemplate = {
    Support: [this.emptyDictEntry, this.customValidators.conditionallyRequired(null, 'Support')],
    SupportStartDate: [
      '',
      [
        this.customValidators.conditionallyRequired(null, 'Start Date'),
        this.customValidators.dateSyntaxValidator('Start Date'),
        this.customValidators.notAfterOtherDateValidator('SupportEndDate', 'End Date', 'Start Date'),
      ],
    ],
    SupportEndDate: [
      '',
      [
        this.customValidators.dateSyntaxValidator('End Date'),
        this.customValidators.notBeforeOtherDateValidator('SupportStartDate', 'Start Date', 'End Date'),
      ],
    ],
    SupportTotalDays: [''],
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
    private qmApiService: QMService,
    private riskEventService: RiskEventService,
    helpService: HelpService,
    private dictionaryService: DictionaryService,
    protected uiControlComponentService: UIControlComponentService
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
      CMFunctionsTree.CriticalCare,
      helpService,
      null,
      uiControlComponentService
    );

    this.formName = 'CriticalCare';
  }

  public async ngOnInit() {
    await this.beforeOnInit();
  }

  public async saveForm() {
    this.beforeSave();
    this.updateModelFromForm();

    this.theData.Comments = this.prepCommentForSave(this.theData.Comments);
    let userFieldsValid = await this.isUserFieldsValid();

    if (this.theForm.valid && userFieldsValid) {
      this.qmApiService.setCriticalCare({ Data: this.theData, ExtScreenData: this.extScreenData }).subscribe(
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
      this.processInvalidSave(CriticalCareTabs);
    }
  }

  protected onAssignedField(fromStorage?: boolean): void {
    this.assignArrayTemplate('Monitors', this.monitorsTemplate);
    this.assignArrayTemplate('Supports', this.supportsTemplate);

    super.onAssignedField(fromStorage);
  }

  protected cleanUpForm(): void {
    this.clearEmpty(this.theData.AdmissionReasons);
    this.clearEmpty(this.theData.Consultants);
    this.clearEmpty(this.theData.Monitors);
    this.clearEmpty(this.theData.Supports);
  }

  protected getTabReferences(): { ByField } {
    return {
      ByField: {
        Acuity: CriticalCareTabs.General,
        AdmissionReasons: CriticalCareTabs.General,
        Consultants: CriticalCareTabs.General,
        DateOfAdmission: CriticalCareTabs.General,
        DateOfDischarge: CriticalCareTabs.General,
        Location: CriticalCareTabs.General,
        Comments: CriticalCareTabs.Comments,
        Monitors: CriticalCareTabs.Support,
        Supports: CriticalCareTabs.Support,
      },
    };
  }

  protected getDataToStore(): CriticalCareStorageEntity {
    this.updateModelFromForm();

    return {
      theData: this.theData,
      extScreenData: this.extScreenData,
      patient: this.patient,
    };
  }

  protected getReactiveForm(): UntypedFormGroup {
    return this.fb.group({
      Acuity: ['', this.customValidators.nonNegativeNumeric()],
      AdmissionReasons: this.fb.array(
        [
          this.fb.group({
            Reason: this.emptyDictEntry,
          }),
        ],
        [this.customValidators.noDuplicateValidator('Reason')]
      ),
      CodeStatus: [this.emptyDictEntry],
      Comments: ['', this.customValidators.noInvalidCacheCharacters()],
      Consultants: this.fb.array(
        [
          this.fb.group({
            Consultant: this.emptyDictEntry,
          }),
        ],
        [this.customValidators.noDuplicateValidator('Consultant')]
      ),
      CriticalCareLOS: [''],
      DateOfAdmission: [
        '',
        [
          Validators.required,
          this.customValidators.dateSyntaxValidator(),
          this.customValidators.notAfterOtherDateValidator('DateOfDischarge', 'Disch Date'),
        ],
      ],
      DateOfDischarge: [
        '',
        [
          this.customValidators.dateSyntaxValidator(),
          this.customValidators.notBeforeOtherDateValidator('DateOfAdmission', 'Admit Date'),
        ],
      ],
      Disposition: [this.emptyDictEntry],
      Extended: [this.emptyDictEntry],
      FromLocation: [this.emptyDictEntry],
      Location: [this.emptyDictEntry, this.customValidators.dictionaryRequiredValidator()],
      Physician: [this.emptyDictEntry],
      Room: [''],
      Specialty: [this.emptyDictEntry],
      Monitors: this.fb.array([]),
      Supports: this.fb.array([]),
      EncounterOID: [''],
      PatientOID: [''],
    });
  }

  protected async setSecureCommentsSettings() {
    this.secureOverride = this.authenticationService.hasFunctionOrWorklistFunctionSecurity('ESCM', true, false);

    let response = await this.riskEventService.getSecureComment('CRITICALCARE.COMMENTS').toPromise();
    this.secureComments = !!response?.Secured;
  }

  protected async loadTheData() {
    let response = await this.qmApiService
      .getCriticalCare(this.encounterOID, this.episodeOID, this.isInquiryMode)
      .toPromise();
    this.theData = response.Data;

    // For some reason, the Get method for new episode does not set patient id and encounter id as it working in other modules.
    // So we need to set it by hand
    if (!this.theData.EncounterOID) {
      this.theData.EncounterOID = this.encounterOID;
    }

    if (!this.theData.PatientOID) {
      this.theData.PatientOID = this.patientOID;
    }

    this.extScreenData = response.ExtScreenData;
  }

  protected assignDataFromStorage(storedData: CriticalCareStorageEntity): void {
    this.theData = storedData.theData;
    this.extScreenData = storedData.extScreenData;
    this.patient = storedData.patient;
  }

  protected async loadLocalDictionaries(): Promise<void> {
    let response = await this.dictionaryService.getDictionaries([
      DictionaryEnum.CritMonitors,
      DictionaryEnum.CritSupports,
    ]);

    const responseLookup = from(response);

    this.monitorsDataDict = responseLookup
      .where((r) => r.DictNum === DictionaryEnum.CritMonitors)
      .first() as DictLookupAndLookupResults;

    this.supportsDataDict = responseLookup
      .where((r) => r.DictNum === DictionaryEnum.CritSupports)
      .first() as DictLookupAndLookupResults;
  }
}
