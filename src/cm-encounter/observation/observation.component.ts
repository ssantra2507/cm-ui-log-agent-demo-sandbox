import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { Observation, EncounterService } from 'projects/cm-midas-api';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { ObservationStorageEntity, ObservationTabs } from 'src/cm-model/public-api';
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
  selector: 'cm-observation',
  templateUrl: './observation.component.html',
  styleUrls: ['./observation.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ObservationComponent extends ModuleComponent<Observation, ObservationStorageEntity> implements OnInit {
  public utils: Utilities = new Utilities();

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
    private encounterService: EncounterService,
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
      CMFunctionsTree.Observation,
      helpService,
      null,
      uiControlComponentService
    );

    this.formName = 'Observation';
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
      this.encounterService.setObservation({ Data: this.theData, ExtScreenData: this.extScreenData }).subscribe(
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
      this.processInvalidSave(ObservationTabs);
    }
  }

  protected cleanUpForm(): void {
    this.clearEmpty(this.theData.DischargeDiagnosis);
    this.clearEmpty(this.theData.Procedures);
  }

  protected getTabReferences(): { ByField } {
    return {
      ByField: {
        StartDate: ObservationTabs.General,
        EndDate: ObservationTabs.General,
        DischargeDiagnosis: ObservationTabs.DischargeDXProcedures,
        Procedures: ObservationTabs.DischargeDXProcedures,
        Comments: ObservationTabs.Comments,
      },
    };
  }

  protected getDataToStore(): ObservationStorageEntity {
    this.updateModelFromForm();

    return {
      theData: this.theData,
      extScreenData: this.extScreenData,
      patient: this.patient,
    };
  }

  protected getReactiveForm(): UntypedFormGroup {
    return this.fb.group({
      EncounterOID: [''],
      PatientOID: [''],
      StartDate: [
        '',
        [
          Validators.required,
          this.customValidators.dateSyntaxValidator(),
          this.customValidators.notAfterOtherDateValidator('EndDate', 'End Date'),
        ],
      ],
      StartTime: ['', this.customValidators.validateTime()],
      ElapsedTime: [''],
      EndDate: [
        '',
        [
          this.customValidators.dateSyntaxValidator(),
          this.customValidators.notBeforeOtherDateValidator('StartDate', 'Start Date'),
        ],
      ],
      EndTime: ['', this.customValidators.validateTime()],
      AttendingPhysician: [this.emptyDictEntry],
      AdmittingPhysician: [this.emptyDictEntry],
      Disposition: [this.emptyDictEntry],
      Location: [this.emptyDictEntry],
      Room: [''],
      Complaint: ['', this.customValidators.noInvalidCacheCharacters()],
      PrincipalPayer: [this.emptyDictEntry],
      SecondaryPayer: [this.emptyDictEntry],
      DischargeDiagnosis: this.fb.array(
        [
          this.fb.group({
            Diagnosis: this.emptyDictEntry,
          }),
        ],
        [this.customValidators.noDuplicateValidator('Diagnosis')]
      ),
      Procedures: this.fb.array(
        [
          this.fb.group({
            Procedure: this.emptyDictEntry,
          }),
        ],
        [this.customValidators.noDuplicateValidator('Procedure')]
      ),
      Comments: ['', this.customValidators.noInvalidCacheCharacters()],
    });
  }

  protected async setSecureCommentsSettings() {
    this.secureOverride = this.authenticationService.hasFunctionOrWorklistFunctionSecurity('ESCM', true, false);

    let response = await this.riskEventService.getSecureComment('OBSERVATION.COMMENTS').toPromise();
    this.secureComments = !!response?.Secured;
  }

  protected async loadTheData() {
    let response = await this.encounterService.getObservation(this.encounterOID, this.isInquiryMode).toPromise();
    this.theData = response.Data;
    // Some Cache Stored Procedures do not return the Patient OID nor Encounter OID for new entries.  Add, if applicable
    if (!this.theData.PatientOID) {
      this.theData.PatientOID = this.patientOID;
    }
    if (!this.theData.EncounterOID) {
      this.theData.EncounterOID = this.encounterOID;
    }
    // Default elapsed time to '00:00' if not set
    if (this.theData.ElapsedTime === '') {
      this.theData.ElapsedTime = '00:00';
    }
    this.extScreenData = response.ExtScreenData;
  }

  protected assignDataFromStorage(storedData: ObservationStorageEntity): void {
    this.theData = storedData.theData;
    this.extScreenData = storedData.extScreenData;
    this.patient = storedData.patient;
  }
}
