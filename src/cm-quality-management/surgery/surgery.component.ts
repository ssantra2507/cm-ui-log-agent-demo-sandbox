import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { Surgery, QMService } from 'projects/cm-midas-api';
import { from } from 'linq-to-typescript';
import { DictionaryEnum, DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { CriticalCareStorageEntity, SurgeryStorageEntity, SurgeryTabs } from 'src/cm-model/public-api';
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
} from 'src/cm-services/public-api';

@Component({
  selector: 'cm-surgery',
  templateUrl: './surgery.component.html',
  styleUrls: ['./surgery.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SurgeryComponent extends ModuleComponent<Surgery, SurgeryStorageEntity> implements OnInit {
  public surgProcDataDict: DictLookupAndLookupResults;
  public surgProcedureTemplate = {
    Procedure: [this.emptyDictEntry],
    NnisRiskFactor: [''],
    InfectionAttribution: null,
  };
  public encProcDataDict: DictLookupAndLookupResults;
  public encProcedureTemplate = {
    Procedure: [this.emptyDictEntry],
    NhsnScore: [''],
    ProcedureAttribution: null,
  };
  public surgTeamDataDict: DictLookupAndLookupResults;

  public surgTeamTemplate = {
    Physician: [this.emptyDictEntry, this.customValidators.conditionallyRequired(null, 'Physician')],
    PhysPosition: [this.emptyDictEntry, this.customValidators.conditionallyRequired(null, 'Position')],
  };
  public hospitalTeamDataDict: DictLookupAndLookupResults;
  public hospitalTeamTemplate = {
    Employee: [this.emptyDictEntry, this.customValidators.conditionallyRequired(null, 'Employee')],
    EmplPosition: [this.emptyDictEntry, this.customValidators.conditionallyRequired(null, 'Position')],
  };
  public positionsDataDict: DictLookupAndLookupResults;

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
      CMFunctionsTree.Surgery,
      helpService
    );

    this.formName = 'Surgery';
  }

  public async ngOnInit() {
    await this.beforeOnInit();
  }

  public async saveForm() {
    this.updateModelFromForm();

    this.beforeSave();

    let userFieldsValid = await this.isUserFieldsValid();

    if (this.theForm.valid && userFieldsValid) {
      this.qmApiService.setSurgery({ Data: this.theData, ExtScreenData: this.extScreenData }).subscribe(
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
      this.processInvalidSave(SurgeryTabs);
    }
  }

  protected onAssignedField(fromStorage?: boolean): void {
    this.assignArrayTemplate('EncounterProcedures', this.encProcedureTemplate);
    this.assignArrayTemplate('Procedures', this.surgProcedureTemplate);
    this.assignArrayTemplate('SurgTeam', this.surgTeamTemplate);
    this.assignArrayTemplate('HospSupport', this.hospitalTeamTemplate);

    super.onAssignedField(fromStorage);
  }

  protected cleanUpForm(): void {
    this.clearEmpty(this.theData.EncounterProcedures);
    this.clearEmpty(this.theData.Procedures);
    this.clearEmpty(this.theData.SurgTeam);
    this.clearEmpty(this.theData.HospSupport);
  }

  protected getTabReferences(): { ByField } {
    return {
      ByField: {
        DateOfSurgery: SurgeryTabs.General,
        Surgeon: SurgeryTabs.General,
        AnesStartTime: SurgeryTabs.Times,
        AnesEndTime: SurgeryTabs.Times,
        PatientTimeIn: SurgeryTabs.Times,
        PatientTimeOut: SurgeryTabs.Times,
        SurgStartTime: SurgeryTabs.Times,
        SurgEndTime: SurgeryTabs.Times,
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
      PatientTimeTotal: [''],
      AnesTime: [''],
      SurgTime: [''],
      AnesStartTime: ['', this.customValidators.validateTime()],
      AnesEndTime: ['', this.customValidators.validateTime()],
      SurgStartTime: ['', this.customValidators.validateTime()],
      SurgEndTime: ['', this.customValidators.validateTime()],
      PatientTimeIn: ['', this.customValidators.validateTime()],
      PatientTimeOut: ['', this.customValidators.validateTime()],
      DateOfSurgery: ['', [Validators.required, this.customValidators.dateSyntaxValidator()]],
      ORRoom: [this.emptyDictEntry],
      SurgClass: [this.emptyDictEntry],
      Status: [this.emptyDictEntry],
      Surgeon: [this.emptyDictEntry, this.customValidators.dictionaryRequiredValidator()],
      Anesthesiologist: [this.emptyDictEntry],
      AnesType: [this.emptyDictEntry],
      AnesRisk: [this.emptyDictEntry],
      Specialty: [this.emptyDictEntry],
      Diagnosis: [''],
      EncounterProcedures: this.fb.array([]),
      Procedures: this.fb.array([]),
      SurgTeam: this.fb.array([]),
      HospSupport: this.fb.array([]),
      EncounterOID: [''],
      PatientOID: [''],
    });
  }

  protected async loadTheData() {
    let response = await this.qmApiService
      .getSurgery(this.encounterOID, this.episodeOID, this.isInquiryMode)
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
      DictionaryEnum.SurgSurgicalProcedures,
      DictionaryEnum.Providers,
      DictionaryEnum.Employees,
      DictionaryEnum.Positions,
    ]);

    const responseLookup = from(response);

    this.surgProcDataDict = responseLookup
      .where((r) => r.DictNum === DictionaryEnum.SurgSurgicalProcedures)
      .first() as DictLookupAndLookupResults;

    this.surgTeamDataDict = responseLookup
      .where((r) => r.DictNum === DictionaryEnum.Providers)
      .first() as DictLookupAndLookupResults;

    this.hospitalTeamDataDict = responseLookup
      .where((r) => r.DictNum === DictionaryEnum.Employees)
      .first() as DictLookupAndLookupResults;

    this.positionsDataDict = responseLookup
      .where((r) => r.DictNum === DictionaryEnum.Positions)
      .first() as DictLookupAndLookupResults;
  }
}
