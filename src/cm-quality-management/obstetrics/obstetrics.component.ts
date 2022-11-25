import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { QMService, Obstetrics } from 'projects/cm-midas-api';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { ObstetricsStorageEntity, ObstetricsTabs } from 'src/cm-model/public-api';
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
  selector: 'cm-obstetrics',
  templateUrl: './obstetrics.component.html',
  styleUrls: ['./obstetrics.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ObstetricsComponent extends ModuleComponent<Obstetrics, ObstetricsStorageEntity> implements OnInit {
  public newBornInfoTemplate = {
    Name: [''],
    Sex: [''],
    Birthdate: [''],
    TimeOfBirth: [''],
    Weight: [''],
    Physician: [''],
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
    helpService: HelpService,
    private riskEventService: RiskEventService,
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
      CMFunctionsTree.Obstetrics,
      helpService,
      null,
      uiControlComponentService
    );

    this.formName = 'OB';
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
      this.qmApiService.setOB({ Data: this.theData, ExtScreenData: this.extScreenData }).subscribe(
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
      this.processInvalidSave(ObstetricsTabs);
    }
  }

  protected onAssignedField(fromStorage?: boolean): void {
    this.assignArrayTemplate('Children', this.newBornInfoTemplate);

    super.onAssignedField(fromStorage);
  }

  protected cleanUpForm(): void {
    this.clearEmpty(this.theData?.AnesthesiaTypes);
    this.clearEmpty(this.theData?.DeliveryParameters);
    this.clearEmpty(this.theData?.MaternalRiskFactors);
    this.clearEmpty(this.theData?.LaborRiskFactors);
  }

  protected getTabReferences(): { ByField } {
    return {
      ByField: {
        DateOfDelivery: ObstetricsTabs.General,
        DeliveryType: ObstetricsTabs.General,
        PregWeeks: ObstetricsTabs.General,
        Gravida: ObstetricsTabs.General,
        LaborLength: ObstetricsTabs.General,
        Para: ObstetricsTabs.General,
        MaterialRiskFactors: ObstetricsTabs.General,
        LaborRiskFactors: ObstetricsTabs.General,
        AnesthesiaTypes: ObstetricsTabs.General,
        DeliveryParameters: ObstetricsTabs.General,
        Comments: ObstetricsTabs.Comments,
      },
    };
  }

  protected getDataToStore(): ObstetricsStorageEntity {
    this.updateModelFromForm();

    return {
      theData: this.theData,
      extScreenData: this.extScreenData,
      patient: this.patient,
    };
  }

  protected getReactiveForm(): UntypedFormGroup {
    return this.fb.group({
      DateOfDelivery: ['', [Validators.required, this.customValidators.dateSyntaxValidator()]],
      DeliveryType: [this.emptyDictEntry, this.customValidators.dictionaryRequiredValidator()],
      PregWeeks: ['', this.customValidators.nonNegativeNumeric()],
      Physician: [this.emptyDictEntry],
      Gravida: ['', this.customValidators.nonNegativeNumeric()],
      LaborLength: ['', this.customValidators.nonNegativeNumeric()],
      Anesthesiologist: [this.emptyDictEntry],
      Para: ['', this.customValidators.nonNegativeNumeric()],
      BloodType: [this.emptyDictEntry],
      MaternalRiskFactors: this.fb.array(
        [
          this.fb.group({
            MaternalRiskFactor: this.emptyDictEntry,
          }),
        ],
        [this.customValidators.noDuplicateValidator('MaternalRiskFactor')]
      ),

      LaborRiskFactors: this.fb.array(
        [
          this.fb.group({
            LaborRiskFacto: this.emptyDictEntry,
          }),
        ],
        [this.customValidators.noDuplicateValidator('LaborRiskFactor')]
      ),
      AnesthesiaTypes: this.fb.array(
        [
          this.fb.group({
            Type: this.emptyDictEntry,
          }),
        ],
        [this.customValidators.noDuplicateValidator('Type')]
      ),
      DeliveryParameters: this.fb.array(
        [
          this.fb.group({
            Parameter: this.emptyDictEntry,
          }),
        ],
        [this.customValidators.noDuplicateValidator('Parameter')]
      ),

      Children: this.fb.array([]),
      Comments: ['', this.customValidators.noInvalidCacheCharacters()],
      EncounterOID: [''],
      PatientOID: [''],
    });
  }

  protected async loadTheData() {
    let response = await this.qmApiService.getOB(this.encounterOID, this.isInquiryMode).toPromise();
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
  protected async setSecureCommentsSettings() {
    this.secureOverride = this.authenticationService.hasFunctionOrWorklistFunctionSecurity('ESCM', true, false);

    let response = await this.riskEventService.getSecureComment('OBSTETRICS.COMMENTS').toPromise();
    this.secureComments = !!response?.Secured;
  }
  protected assignDataFromStorage(storedData: ObstetricsStorageEntity): void {
    this.theData = storedData.theData;
    this.extScreenData = storedData.extScreenData;
    this.patient = storedData.patient;
  }
}
