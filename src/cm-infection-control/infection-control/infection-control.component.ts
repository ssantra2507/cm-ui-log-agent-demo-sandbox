import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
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
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { InfectionControlStorageEntity, InfectionControlTabs } from 'src/cm-model/infection-control';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ICService, InfectionControl } from 'projects/cm-midas-api';
import { HelpService } from 'src/cm-help/service/help.service';
import { DictionaryEnum, DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { from } from 'linq-to-typescript';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';

@Component({
  selector: 'cm-app-infection-control',
  templateUrl: './infection-control.component.html',
  styleUrls: ['./infection-control.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InfectionControlComponent
  extends ModuleComponent<InfectionControl, InfectionControlStorageEntity>
  implements OnInit
{
  public agencyDataDict: DictLookupAndLookupResults;
  public agencyTemplate = {
    ReportedAgency: [this.emptyDictEntry],
    ReportedDate: ['', this.customValidators.dateSyntaxValidator('Reported Date')],
  };

  public predispTreatmentDataDict: DictLookupAndLookupResults;
  public predispTreatmentTemplate = {
    Treatment: [this.emptyDictEntry],
    DateTreatmentStarts: [
      '',
      [
        this.customValidators.conditionallyRequired(['DateTreatmentStops'], 'Start Date'),
        this.customValidators.dateSyntaxValidator('Start Date'),
        this.customValidators.notAfterOtherDateValidator('DateTreatmentStops', 'End Date', 'Start Date'),
      ],
    ],
    DateTreatmentStops: [
      '',
      [
        this.customValidators.dateSyntaxValidator('End Date'),
        this.customValidators.notBeforeOtherDateValidator('DateTreatmentStarts', 'Start Date', 'End Date'),
      ],
    ],
    TreatmentTotalDays: [''],
  };

  public surgicalProcedureDataDict: DictLookupAndLookupResults;
  public surgicalProcedureTemplate = {
    Procedure: [this.emptyDictEntry],
    InfectionAttribution: [],
    NnisRiskFactor: [''],
  };

  public encounterProcedureDataDict: DictLookupAndLookupResults;
  public encounterProcedureTemplate = {
    Procedure: [this.emptyDictEntry],
    ProcedureAttribution: [''],
    NhsnScore: [''],
  };

  public labAntimicrobialDataDict: DictLookupAndLookupResults;
  public sensitivitiesDataDict: DictLookupAndLookupResults;
  public get sensitivitiesTemplate() {
    return {
      LabAntimicrobial: [this.emptyDictEntry],
      Sensitivity: [this.emptyDictEntry],
    };
  }

  public organismDataDict: DictLookupAndLookupResults;
  public organismTemplate = {
    Organism: [this.emptyDictEntry],
    Sensitivities: this.fb.array([this.fb.group(this.sensitivitiesTemplate)]),
  };

  public antimicrobialsDataDict: DictLookupAndLookupResults;
  public antimicrobialsRouteDataDict: DictLookupAndLookupResults;
  public antimicrobialsTemplate = {
    Antimicrobial: [this.emptyDictEntry],
    AntimicrobialDose: ['', this.customValidators.noInvalidCacheCharacters()],
    AntimicrobialRoute: [this.emptyDictEntry],
    DateAntimicrobialStarts: [
      '',
      [
        this.customValidators.dateSyntaxValidator(),
        this.customValidators.conditionallyRequired(['DateAntimicrobialStops'], 'Start Date'),
        this.customValidators.notAfterOtherDateValidator('DateAntimicrobialStops', 'End Date', 'Start Date'),
      ],
    ],
    DateAntimicrobialStops: [
      '',
      [
        this.customValidators.dateSyntaxValidator(),
        this.customValidators.notBeforeOtherDateValidator('DateAntimicrobialStarts', 'Start Date', 'End Date'),
      ],
    ],
  };

  public isolationsDataDict: DictLookupAndLookupResults;
  public isolationsTemplate = {
    IsolationType: [this.emptyDictEntry],
    DateIsolationStarts: [
      '',
      [
        this.customValidators.dateSyntaxValidator(),
        this.customValidators.conditionallyRequired(['DateIsolationStops'], 'Start Date'),
        this.customValidators.notAfterOtherDateValidator('DateIsolationStops', 'End Date', 'Start Date'),
      ],
    ],
    DateIsolationStops: [
      '',
      [
        this.customValidators.dateSyntaxValidator(),
        this.customValidators.notBeforeOtherDateValidator('DateIsolationStarts', 'Start Date', 'End Date'),
      ],
    ],
  };

  public riskFactorsDataDict: DictLookupAndLookupResults;
  public riskFactorsTemplate = {
    Factor: [this.emptyDictEntry],
  };

  public diagnosticsDataDict: DictLookupAndLookupResults;
  public diagnosticsTemplate = {
    Diagnostic: [this.emptyDictEntry],
  };

  public implantsDataDict: DictLookupAndLookupResults;
  public implantsTemplate = {
    Implant: [this.emptyDictEntry],
  };

  public preopAntimicrobialsDataDict: DictLookupAndLookupResults;
  public preopAntimicrobialsRouteDataDict: DictLookupAndLookupResults;
  public preopAntimicrobialsTemplate = {
    PreopAntimicrobial: [this.emptyDictEntry],
    PreopAntimicrobialDose: ['', this.customValidators.noInvalidCacheCharacters()],
    PreopAntimicrobialRoute: [this.emptyDictEntry],
    PreopAntimicrobialDateGiven: ['', this.customValidators.dateSyntaxValidator()],
    PreopAntimicrobialTimeGiven: ['', this.customValidators.validateTime()],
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
    helpService: HelpService,
    commonPropertiesService: CommonPropertiesService,
    private icApiService: ICService,
    private dictionaryService: DictionaryService,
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
      CMFunctionsTree.InfectionControl,
      helpService,
      commonPropertiesService
    );
    this.formName = 'InfectionCtrl';
  }

  async ngOnInit(): Promise<void> {
    await this.beforeOnInit();
  }

  public async saveForm(): Promise<void> {
    this.updateModelFromForm();

    this.theData.Comments = this.prepCommentForSave(this.theData.Comments);

    this.beforeSave();

    let userFieldsValid = await this.isUserFieldsValid();

    if (this.theForm.valid && userFieldsValid) {
      // Your Set data call from step #1
      this.icApiService.setInfectionControl({ Data: this.theData, ExtScreenData: this.extScreenData }).subscribe(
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
      this.processInvalidSave(InfectionControlTabs);
    }
  }

  protected cleanUpForm(): void {
    this.clearEmpty(this.theData.Antimicrobials);
    this.clearEmpty(this.theData.AttachedResults);
    this.clearEmpty(this.theData.Diagnostics);
    this.clearEmpty(this.theData.Implants);
    this.clearEmpty(this.theData.Isolations);
    this.theData.Organisms?.forEach((organism) => this.clearEmpty(organism?.Sensitivities));
    this.clearEmpty(this.theData.Organisms);
    this.clearEmpty(this.theData.PredispTreatment);
    this.clearEmpty(this.theData.PreopAntimicrobials);
    this.clearEmpty(this.theData.Agency);
    this.clearEmpty(this.theData.RiskFactors);
    this.clearEmpty(this.theData.Procedures);
    this.clearEmpty(this.theData.EncounterProcedures);
    this.clearEmpty(this.theData.Files);
    this.clearEmpty(this.theData.Results);
  }
  protected getTabReferences() {
    return {
      ByField: {
        InfectionType: InfectionControlTabs.General,
        CultureSite: InfectionControlTabs.General,
        Location: InfectionControlTabs.General,
        Room: InfectionControlTabs.General,
        Agency: InfectionControlTabs.General,
        PredispTreatment: InfectionControlTabs.General,
        DateOfSurgery: InfectionControlTabs.Physician,
        SurgStartTime: InfectionControlTabs.Physician,
        SurgEndTime: InfectionControlTabs.Physician,
        Procedures: InfectionControlTabs.Physician,
        // EncounterProcedures: InfectionControlTabs.Physician,
        Organisms: InfectionControlTabs.Organisms,
        Antimicrobials: InfectionControlTabs.Organisms,
        Isolations: InfectionControlTabs.Organisms,
        PreopAntimicrobials: InfectionControlTabs.priorConditions,
      },
    };
  }
  protected getDataToStore(): InfectionControlStorageEntity {
    this.updateModelFromForm();

    return {
      theData: this.theData,
      extScreenData: this.extScreenData,
      patient: this.patient,
    };
  }

  protected getReactiveForm(): UntypedFormGroup {
    return this.fb.group({
      DateOfOnset: ['', [Validators.required, this.customValidators.dateSyntaxValidator()]],
      Infection: [this.emptyDictEntry],
      //General tab
      InfectionType: [this.emptyDictEntry, this.customValidators.dictionaryRequiredValidator()],
      CultSource: [this.emptyDictEntry],
      CultureSite: ['', this.customValidators.noInvalidCacheCharacters()],
      Location: [this.emptyDictEntry, this.customValidators.dictionaryRequiredValidator()],
      Room: ['', this.customValidators.noInvalidCacheCharacters()],
      Reportable: [''],
      Agency: this.fb.array([], [this.customValidators.gridFieldRequired('ReportedAgency', 'Agency')]),
      PredispTreatment: this.fb.array([], [this.customValidators.gridFieldRequired('Treatment', 'Treatment')]),
      //physician/surgery Tab
      Physician: [this.emptyDictEntry],
      ORRoom: [this.emptyDictEntry],
      AnesType: [this.emptyDictEntry],
      AnesRisk: [this.emptyDictEntry],
      SurgClass: [this.emptyDictEntry],
      DateOfSurgery: ['', this.customValidators.dateSyntaxValidator()],
      SurgStartTime: [
        '',
        [
          this.customValidators.validateTime(),
          this.customValidators.conditionallyRequired(['SurgEndTime'], 'Start Time'),
        ],
      ],
      SurgEndTime: [
        '',
        [
          this.customValidators.validateTime(),
          this.customValidators.conditionallyRequired(['SurgStartTime'], 'End Time'),
        ],
      ],
      SurgTime: [''],
      Procedures: this.fb.array([], [this.customValidators.gridFieldRequired('Procedure', 'Procedure')]),
      EncounterProcedures: this.fb.array([]),
      //Organisms/Antimicrobials
      Organisms: this.fb.array([]),
      Antimicrobials: this.fb.array([], [this.customValidators.gridFieldRequired('Antimicrobial', 'Antimicrobial')]),
      Isolations: this.fb.array([], [this.customValidators.gridFieldRequired('IsolationType', 'IsolationType')]),
      Isolation: [''],
      //comment Tab
      Comments: ['', this.customValidators.noInvalidCacheCharacters()],
      //prior conditions/Test tab
      RiskFactors: this.fb.array([]),
      Diagnostics: this.fb.array([]),
      Implants: this.fb.array([]),
      Readmit: [''],
      PreopAntimicrobials: this.fb.array(
        [],
        [this.customValidators.gridFieldRequired('PreopAntimicrobial', 'PreopAntimicrobial')]
      ),
      InfoSource: [this.emptyDictEntry],
      Tracer: ['', this.customValidators.noInvalidCacheCharacters()],
      //Microbiology Results tab
      Results: this.fb.array([]),
    });
  }

  protected async setSecureCommentsSettings() {
    this.secureOverride = this.authenticationService.hasFunctionOrWorklistFunctionSecurity('ESCM', true, false); //always the same

    //form dependant
    let response = await this.riskEventService.getSecureComment('INFECTIONCONTROL.COMMENTS').toPromise();
    this.secureComments = !!response?.Secured;
  }

  protected async loadTheData() {
    let response = await this.icApiService
      .getInfectionControl(this.encounterOID, this.episodeOID, this.isInquiryMode)
      .toPromise();
    this.theData = response.Data;
    this.extScreenData = response.ExtScreenData;

    if (!this.theData.EncounterOID) {
      this.theData.EncounterOID = this.encounterOID;
    }
    if (!this.theData.PatientOID) {
      this.theData.PatientOID = this.patientOID;
    }
  }

  protected assignDataFromStorage(storedData: InfectionControlStorageEntity): void {
    this.theData = storedData.theData;
    this.extScreenData = storedData.extScreenData;
    this.patient = storedData.patient;
  }

  protected onAssignedField(fromStorage?: boolean): void {
    this.assignArrayTemplate('Agency', this.agencyTemplate);
    this.assignArrayTemplate('PredispTreatment', this.predispTreatmentTemplate);
    this.assignArrayTemplate('Procedures', this.surgicalProcedureTemplate);
    this.assignArrayTemplate('EncounterProcedures', this.encounterProcedureTemplate);

    this.assignArrayTemplate('Antimicrobials', this.antimicrobialsTemplate);
    this.assignArrayTemplate('Isolations', this.isolationsTemplate);
    this.assignArrayTemplate('RiskFactors', this.riskFactorsTemplate);
    this.assignArrayTemplate('Diagnostics', this.diagnosticsTemplate);
    this.assignArrayTemplate('Implants', this.implantsTemplate);
    this.assignArrayTemplate('PreopAntimicrobials', this.preopAntimicrobialsTemplate);

    super.onAssignedField(fromStorage);
  }

  protected afterUserFieldsLoaded(): void {
    this.assignArrayTemplate('Organisms', this.organismTemplate, true);
    this.assignChildArrayTemplate('Organisms', 'Sensitivities', this.sensitivitiesTemplate);
    this.theForm.get('Organisms').patchValue(this.theData?.Organisms);
  }

  protected async loadLocalDictionaries(): Promise<void> {
    let response = await this.dictionaryService.getDictionaries([
      DictionaryEnum.InfAgency,
      DictionaryEnum.InfPredispRx,
      DictionaryEnum.SurgSurgicalProcedures,
      DictionaryEnum.ProceduresICD9AndCPT4,
      DictionaryEnum.InfCultOrganisms,
      DictionaryEnum.InfLabAntimicrobials,
      DictionaryEnum.InfSensitivities,
      DictionaryEnum.InfAntimicrobials,
      DictionaryEnum.DrugRouteOfAdmin,
      DictionaryEnum.InfIsolationType,
      DictionaryEnum.InfRiskFactors,
      DictionaryEnum.InfDiagnostics,
      DictionaryEnum.InfImplants,
    ]);

    const responseLookup = from(response);

    this.agencyDataDict = responseLookup
      .where((r) => r.DictNum === DictionaryEnum.InfAgency)
      .first() as DictLookupAndLookupResults;

    this.predispTreatmentDataDict = responseLookup
      .where((r) => r.DictNum === DictionaryEnum.InfPredispRx)
      .first() as DictLookupAndLookupResults;

    this.surgicalProcedureDataDict = responseLookup
      .where((r) => r.DictNum === DictionaryEnum.SurgSurgicalProcedures)
      .first() as DictLookupAndLookupResults;
    //to do need to check on encounter procedure grid
    this.encounterProcedureDataDict = responseLookup
      .where((r) => r.DictNum === DictionaryEnum.ProceduresICD9AndCPT4)
      .first() as DictLookupAndLookupResults;

    this.organismDataDict = responseLookup
      .where((r) => r.DictNum === DictionaryEnum.InfCultOrganisms)
      .first() as DictLookupAndLookupResults;

    this.labAntimicrobialDataDict = responseLookup
      .where((r) => r.DictNum === DictionaryEnum.InfLabAntimicrobials)
      .first() as DictLookupAndLookupResults;

    this.sensitivitiesDataDict = responseLookup
      .where((r) => r.DictNum === DictionaryEnum.InfSensitivities)
      .first() as DictLookupAndLookupResults;

    this.preopAntimicrobialsDataDict = this.antimicrobialsDataDict = responseLookup
      .where((r) => r.DictNum === DictionaryEnum.InfAntimicrobials)
      .first() as DictLookupAndLookupResults;

    this.preopAntimicrobialsRouteDataDict = this.antimicrobialsRouteDataDict = responseLookup
      .where((r) => r.DictNum === DictionaryEnum.DrugRouteOfAdmin)
      .first() as DictLookupAndLookupResults;

    this.isolationsDataDict = responseLookup
      .where((r) => r.DictNum === DictionaryEnum.InfIsolationType)
      .first() as DictLookupAndLookupResults;

    this.riskFactorsDataDict = responseLookup
      .where((r) => r.DictNum === DictionaryEnum.InfRiskFactors)
      .first() as DictLookupAndLookupResults;

    this.diagnosticsDataDict = responseLookup
      .where((r) => r.DictNum === DictionaryEnum.InfDiagnostics)
      .first() as DictLookupAndLookupResults;

    this.implantsDataDict = responseLookup
      .where((r) => r.DictNum === DictionaryEnum.InfImplants)
      .first() as DictLookupAndLookupResults;
  }
}
