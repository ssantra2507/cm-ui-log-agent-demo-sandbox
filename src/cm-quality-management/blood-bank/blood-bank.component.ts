import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { from } from 'linq-to-typescript';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { BloodBank, QMService } from 'projects/cm-midas-api';
import { DictionaryEnum, DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { BloodBankStorageEntity, BloodBankTabs, CriticalCareStorageEntity } from 'src/cm-model/public-api';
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
  selector: 'cm-blood-bank',
  templateUrl: './blood-bank.component.html',
  styleUrls: ['./blood-bank.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BloodBankComponent extends ModuleComponent<BloodBank, BloodBankStorageEntity> implements OnInit {
  public componentsDataDict: DictLookupAndLookupResults;
  public orderTypeDataDict: DictLookupAndLookupResults;
  public componentsTemplate = {
    Component: [this.emptyDictEntry],
    OrderType: [this.emptyDictEntry],
    UnitsTransfused: ['', [this.customValidators.nonNegativeNumeric()]],
    DateOfTransfusion: ['', [this.customValidators.dateSyntaxValidator('Date')]],
    TimeOfTransfusion: ['', [this.customValidators.validateTime()]],
  };
  secureEpisodeComments: boolean;
  secureAction: boolean;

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
      CMFunctionsTree.BloodBank,
      helpService
    );

    this.formName = 'Blood';
  }

  public async ngOnInit() {
    await this.beforeOnInit();
    this.getSecureComments();
  }

  public async saveForm() {
    this.updateModelFromForm();

    this.theData._Abstract = this.prepCommentForSave(this.theData._Abstract);
    this.theData.EpisodeComments = this.prepCommentForSave(this.theData.EpisodeComments);
    this.theData.Action = this.prepCommentForSave(this.theData.Action);

    this.beforeSave();
    let userFieldsValid = await this.isUserFieldsValid();
    if (this.theForm.valid && userFieldsValid) {
      this.qmApiService.setBloodBank({ Data: this.theData, ExtScreenData: this.extScreenData }).subscribe(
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
      this.processInvalidSave(BloodBankTabs);
    }
  }

  protected onAssignedField(fromStorage?: boolean): void {
    this.assignArrayTemplate('Components', this.componentsTemplate);

    super.onAssignedField(fromStorage);
  }

  protected cleanUpForm(): void {
    this.clearEmpty(this.theData.Components);
  }

  protected getTabReferences(): { ByField } {
    return {
      ByField: {
        Components: BloodBankTabs.General,
        DateOfTransfusion: BloodBankTabs.General,
        UnitsTransfused: BloodBankTabs.General,
        TimeOfTransfusionn: BloodBankTabs.General,
        _Abstract: BloodBankTabs.Abstract,
        Action: BloodBankTabs.Abstract,
        Comments: BloodBankTabs.Comments,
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
      Components: this.fb.array([], [this.customValidators.gridFieldRequired('Component', 'Component')]),
      FinalDisposition: [this.emptyDictEntry],
      EpisodeComments: ['', this.customValidators.noInvalidCacheCharacters()],
      Action: ['', this.customValidators.noInvalidCacheCharacters()],
      Tracer: ['', this.customValidators.noInvalidCacheCharacters()],
      _Abstract: ['', this.customValidators.noInvalidCacheCharacters()],
      EncounterOID: [''],
      PatientOID: [''],
    });
  }

  /** Get the various flags that indicate whether comments are secured */
  public getSecureComments(): void {
    this.secureOverride = this.authenticationService.hasFunctionOrWorklistFunctionSecurity('ESCM', true, false);

    this.riskEventService.getSecureComment('BLOODBANK.ABSTRACT').subscribe((response) => {
      this.secureComments = response.Secured;
    });
    this.riskEventService.getSecureComment('BLOODBANK.EPISODECOMMENTS').subscribe((response) => {
      this.secureEpisodeComments = response.Secured;
    });
    this.riskEventService.getSecureComment('BLOODBANK.ACTION').subscribe((response) => {
      this.secureAction = response.Secured;
    });
  }

  protected async loadTheData() {
    let response = await this.qmApiService.getBloodBank(this.encounterOID, this.isInquiryMode).toPromise();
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

  protected assignDataFromStorage(storedData: BloodBankStorageEntity): void {
    this.theData = storedData.theData;
    this.extScreenData = storedData.extScreenData;
    this.patient = storedData.patient;
  }

  protected async loadLocalDictionaries(): Promise<void> {
    let response = await this.dictionaryService.getDictionaries([
      DictionaryEnum.BloodComponents,
      DictionaryEnum.BloodOrderType,
      DictionaryEnum.QMDisposition,
    ]);

    const responseLookup = from(response);

    this.componentsDataDict = responseLookup
      .where((r) => r.DictNum === DictionaryEnum.BloodComponents)
      .first() as DictLookupAndLookupResults;

    this.orderTypeDataDict = responseLookup
      .where((r) => r.DictNum === DictionaryEnum.BloodOrderType)
      .first() as DictLookupAndLookupResults;
  }
}
