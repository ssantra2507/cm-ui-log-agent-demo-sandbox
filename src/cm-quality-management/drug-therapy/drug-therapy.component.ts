import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { DrugTherapy, QMService } from 'projects/cm-midas-api';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { DrugTherapyStorageEntity, QMEventTabs } from 'src/cm-model/public-api';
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
  RiskEventService,
} from 'src/cm-services/public-api';

import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';

@Component({
  selector: 'cm-drug-therapy',
  templateUrl: './drug-therapy.component.html',
  styleUrls: ['./drug-therapy.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DrugTherapyComponent extends ModuleComponent<DrugTherapy, DrugTherapyStorageEntity> implements OnInit {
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
      CMFunctionsTree.DrugTherapy,
      helpService,
      null,
      uiControlComponentService
    );

    this.formName = 'DrugTherapy';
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
      this.qmApiService.setDrugTherapy({ Data: this.theData, ExtScreenData: this.extScreenData }).subscribe(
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
      this.processInvalidSave(QMEventTabs);
    }
  }

  protected cleanUpForm(): void {
    this.clearEmpty(this.theData.AdverseReactions);
  }

  protected getTabReferences(): { ByField } {
    return {
      ByField: {
        DateAdministered: QMEventTabs.General,
        Drug: QMEventTabs.General,
        AdverseReactions: QMEventTabs.General,
        Comments: QMEventTabs.Comments,
      },
    };
  }

  protected getDataToStore(): DrugTherapyStorageEntity {
    this.updateModelFromForm();

    return {
      theData: this.theData,
      extScreenData: this.extScreenData,
      patient: this.patient,
    };
  }

  protected getReactiveForm(): UntypedFormGroup {
    return this.fb.group({
      AdverseReactions: this.fb.array(
        [
          this.fb.group({
            Reaction: this.emptyDictEntry,
          }),
        ],
        [this.customValidators.noDuplicateValidator('Reaction')]
      ),
      BloodLevel: ['', this.customValidators.noInvalidCacheCharacters()],
      DateAdministered: ['', this.customValidators.dateSyntaxValidator()],
      Dose: ['', this.customValidators.noInvalidCacheCharacters()],
      Drug: [this.emptyDictEntry, this.customValidators.dictionaryRequiredValidator()],
      Duration: ['', this.customValidators.noInvalidCacheCharacters()],
      EncounterOID: [''],
      Frequency: [this.emptyDictEntry],
      Indication: [this.emptyDictEntry],
      Justified: [''],
      PatientOID: [''],
      Physician: [this.emptyDictEntry],
      Route: [this.emptyDictEntry],
      Tracer: ['', this.customValidators.noInvalidCacheCharacters()],
      Use: [this.emptyDictEntry],
      Comments: ['', this.customValidators.noInvalidCacheCharacters()],
    });
  }

  protected async setSecureCommentsSettings() {
    this.secureOverride = this.authenticationService.hasFunctionOrWorklistFunctionSecurity('ESCM', true, false);

    let response = await this.coreService.getSecureComment('DRUGTHERAPY.COMMENTS').toPromise();
    this.secureComments = !!response?.Secured;
  }

  protected async loadTheData() {
    let response = await this.qmApiService
      .getDrugTherapy(this.encounterOID, this.episodeOID, this.isInquiryMode)
      .toPromise();
    this.theData = response.Data;
    // Some Cache Stored Procedures do not return the Patient OID nor Encounter OID for new entries.  Add, if applicable
    if (!this.theData.PatientOID) {
      this.theData.PatientOID = this.patientOID;
    }
    if (!this.theData.EncounterOID) {
      this.theData.EncounterOID = this.encounterOID;
    }
    this.extScreenData = response.ExtScreenData;
  }

  protected assignDataFromStorage(storedData: DrugTherapyStorageEntity): void {
    this.theData = storedData.theData;
    this.extScreenData = storedData.extScreenData;
    this.patient = storedData.patient;
  }
   /**
   * Loads Help Documentation
   */
   public loadHelpDocument(): void {
    this.helpService.loadHelpDocument('QualityManagement_QM');
  }
}
