import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { ICService, MicrobiologyResults } from 'projects/cm-midas-api';
import { DictionaryEnum, DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { from } from 'linq-to-typescript';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { MicrobiologyStorageEntity, MicrobiologyTabs } from 'src/cm-model/infection-control';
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
  selector: 'cm-microbiology',
  templateUrl: './microbiology.component.html',
  styleUrls: ['./microbiology.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MicrobiologyComponent
  extends ModuleComponent<MicrobiologyResults, MicrobiologyStorageEntity>
  implements OnInit
{
  public organismDataDict: DictLookupAndLookupResults;
  public organismMethodDataDict: DictLookupAndLookupResults;
  public organismTemplate = {
    Organism: [this.emptyDictEntry],
    Method: [this.emptyDictEntry],
    Susceptibilities: this.fb.array([this.fb.group(this.susceptibilitiesTemplate)]),
  };

  public labAntimicrobialDataDict: DictLookupAndLookupResults;
  public sensitivitiesDataDict: DictLookupAndLookupResults;
  public get susceptibilitiesTemplate() {
    return {
      LabAntimicrobial: [this.emptyDictEntry],
      ResultValue: ['', this.customValidators.noInvalidCacheCharacters()],
      Resistance: [this.emptyDictEntry],
    };
  }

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
    private icApiService: ICService,
    private dictionaryService: DictionaryService,
    private riskEventService: RiskEventService,
    helpService: HelpService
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
      CMFunctionsTree.Microbiology,
      helpService
    );

    this.formName = 'Microbiology';
  }

  public async ngOnInit() {
    await this.beforeOnInit();
  }

  public async saveForm(): Promise<void> {
    this.updateModelFromForm();

    this.theData.Comments = this.prepCommentForSave(this.theData.Comments);

    this.beforeSave();

    let userFieldsValid = await this.isUserFieldsValid();

    if (this.theForm.valid && userFieldsValid) {
      // Your Set data call from step #1
      this.icApiService.setMicrobiologyResults({ Data: this.theData, ExtScreenData: this.extScreenData }).subscribe(
        (response) => {
          if (response) {
            this.afterSuccessfulSave();
          } else {
            this.toastr.error('Unable to save the form');
          }
        },
        (err) => this.handleError(err, 'Unable to save the form')
      );
    } else {
      this.processInvalidSave(MicrobiologyTabs);
    }
  }

  protected cleanUpForm(): void {
    this.clearEmpty(this.theData.Organisms);
  }

  protected getTabReferences(): { ByField } {
    return {
      ByField: {
        ResultID: MicrobiologyTabs.General,
        CultureSite: MicrobiologyTabs.General,
        CollectRoom: MicrobiologyTabs.General,
        CollectDate: MicrobiologyTabs.General,
        CollectTime: MicrobiologyTabs.General,
        ReceivedDate: MicrobiologyTabs.General,
        ReceivedTime: MicrobiologyTabs.General,
        OrderNumber: MicrobiologyTabs.General,
        ResultStatus: MicrobiologyTabs.General,
        StatusDate: MicrobiologyTabs.General,
        StatusTime: MicrobiologyTabs.General,
        Organisms: MicrobiologyTabs.Organisms,
        Comments: MicrobiologyTabs.Comments,
      },
    };
  }

  protected getDataToStore(): MicrobiologyStorageEntity {
    this.updateModelFromForm();

    return {
      theData: this.theData,
      extScreenData: this.extScreenData,
      patient: this.patient,
    };
  }

  protected getReactiveForm(): UntypedFormGroup {
    return this.fb.group({
      ResultID: ['', [Validators.required]],
      CultureSource: [this.emptyDictEntry],
      CultureSite: ['', this.customValidators.noInvalidCacheCharacters()],
      CultureLocation: [this.emptyDictEntry],
      CollectRoom: ['', this.customValidators.noInvalidCacheCharacters()],
      CollectDate: ['', this.customValidators.dateSyntaxValidator()],
      CollectTime: ['', this.customValidators.validateTime()],
      ReceivedDate: ['', this.customValidators.dateSyntaxValidator()],
      ReceivedTime: ['', this.customValidators.validateTime()],
      OrderingProvider: [this.emptyDictEntry],
      DiagnosticTest: [this.emptyDictEntry],
      OrderNumber: ['', this.customValidators.noInvalidCacheCharacters()],
      ResultStatus: ['', this.customValidators.noInvalidCacheCharacters()],
      StatusDate: ['', this.customValidators.dateSyntaxValidator()],
      StatusTime: ['', this.customValidators.validateTime()],
      ResultReviewStatus: [this.emptyDictEntry],
      InterfaceTransaction: [''],
      EncounterOID: [''],
      PatientOID: [''],
      //Organisms/Antibiotics tab
      Organisms: this.fb.array([]),
      //comments tab
      Comments: ['', this.customValidators.noInvalidCacheCharacters()],
    });
  }

  protected async setSecureCommentsSettings() {
    this.secureOverride = this.authenticationService.hasFunctionOrWorklistFunctionSecurity('ESCM', true, false);

    let response = await this.riskEventService.getSecureComment('MICROBIOLOGY.COMMENTS').toPromise();
    this.secureComments = !!response?.Secured;
  }

  protected async loadTheData() {
    let response = await this.icApiService
      .getMicrobiologyResults(this.encounterOID, this.episodeOID, this.isInquiryMode)
      .toPromise();
    this.theData = response.Data;
    this.extScreenData = response.ExtScreenData;
    // Some Cache Stored Procedures do not return the Patient OID nor Encounter OID for new entries.  Add, if applicable
    if (!this.theData.PatientOID) {
      this.theData.PatientOID = this.patientOID;
    }
    if (!this.theData.EncounterOID) {
      this.theData.EncounterOID = this.encounterOID;
    }
  }

  protected assignDataFromStorage(storedData: MicrobiologyStorageEntity): void {
    this.theData = storedData.theData;
    this.extScreenData = storedData.extScreenData;
    this.patient = storedData.patient;
  }

  protected onAssignedField(fromStorage?: boolean): void {
    super.onAssignedField(fromStorage);
  }

  protected afterUserFieldsLoaded(): void {
    this.assignArrayTemplate('Organisms', this.organismTemplate, true);
    this.assignChildArrayTemplate('Organisms', 'Susceptibilities', this.susceptibilitiesTemplate);
    this.theForm.get('Organisms').patchValue(this.theData?.Organisms);
  }

  protected async loadLocalDictionaries(): Promise<void> {
    let response = await this.dictionaryService.getDictionaries([
      DictionaryEnum.InfCultOrganisms,
      DictionaryEnum.InfOrganismMethod,
      DictionaryEnum.InfLabAntimicrobials,
      DictionaryEnum.InfSensitivities,
    ]);

    const responseLookup = from(response);

    this.organismDataDict = responseLookup
      .where((r) => r.DictNum === DictionaryEnum.InfCultOrganisms)
      .first() as DictLookupAndLookupResults;

    this.organismMethodDataDict = responseLookup
      .where((r) => r.DictNum === DictionaryEnum.InfOrganismMethod)
      .first() as DictLookupAndLookupResults;

    this.labAntimicrobialDataDict = responseLookup
      .where((r) => r.DictNum === DictionaryEnum.InfLabAntimicrobials)
      .first() as DictLookupAndLookupResults;

    this.sensitivitiesDataDict = responseLookup
      .where((r) => r.DictNum === DictionaryEnum.InfSensitivities)
      .first() as DictLookupAndLookupResults;
  }
}
