import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { from } from 'linq-to-typescript';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { Authorization, RegistrationService } from 'projects/cm-midas-api';
import { DictionaryEnum, DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { AuthorizationStorageEntity, AuthorizationTabs } from 'src/cm-model/public-api';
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
  selector: 'cm-authorization',
  templateUrl: './authorization.component.html',
  styleUrls: ['./authorization.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuthorizationComponent
  extends ModuleComponent<Authorization, AuthorizationStorageEntity>
  implements OnInit
{
  /** Current Authorization ID */
  public authorizationOID: number;

  public authorizationServiceDataDict: DictLookupAndLookupResults;
  public typeOfServiceDataDict: DictLookupAndLookupResults;
  public authorizationServicesTemplate = {
    AuthorizationService: [
      this.emptyDictEntry,
      this.customValidators.conditionallyRequired(null, 'AuthorizationService'),
    ],
    TypeOfService: [this.emptyDictEntry, this.customValidators.conditionallyRequired(null, 'TypeOfService')],
    StartDate: [
      '',
      [
        this.customValidators.conditionallyRequired(null, 'Start Date'),
        this.customValidators.dateSyntaxValidator('Start Date'),
        this.customValidators.notAfterOtherDateValidator('EndDate', 'End Date', 'Start Date'),
      ],
    ],
    EndDate: [
      '',
      [
        this.customValidators.dateSyntaxValidator('End Date'),
        this.customValidators.notBeforeOtherDateValidator('StartDate', 'Start Date', 'End Date'),
      ],
    ],
    FollowUpDate: [
      '',
      [
        this.customValidators.dateSyntaxValidator('FollowUp Date'),
        this.customValidators.notBeforeOtherDateValidator('EndDate', 'Start Date', 'End Date'),
      ],
    ],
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
    private registrationService: RegistrationService,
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
      CMFunctionsTree.Authorization,
      helpService
    );

    this.formName = 'PatAuth';
  }

  public async ngOnInit() {
    await this.beforeOnInit();
  }

  public async saveForm() {
    this.beforeSave();
    this.updateModelFromForm();

    let userFieldsValid = await this.isUserFieldsValid();

    if (this.theForm.valid && userFieldsValid) {
      this.registrationService
        .setPatientAuthorization({ Data: this.theData, ExtScreenData: this.extScreenData })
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
      this.processInvalidSave(AuthorizationTabs);
    }
  }

  protected onAssignedField(fromStorage?: boolean): void {
    this.assignArrayTemplate('AuthorizationServices', this.authorizationServicesTemplate);

    super.onAssignedField(fromStorage);
  }

  protected cleanUpForm(): void {
    this.clearEmpty(this.theData.AuthorizationServices);
  }

  protected getTabReferences(): { ByField } {
    return {
      ByField: {
        AuthorizationNumber: AuthorizationTabs.General,
        DateAuthorized: AuthorizationTabs.General,
        AuthorizationServices: AuthorizationTabs.Services,
      },
    };
  }

  protected getDataToStore(): AuthorizationStorageEntity {
    this.updateModelFromForm();

    return {
      theData: this.theData,
      extScreenData: this.extScreenData,
      patient: this.patient,
    };
  }

  protected getReactiveForm(): UntypedFormGroup {
    return this.fb.group({
      AuthorizationNo: [''],
      DateAuthorized: ['', this.customValidators.dateSyntaxValidator()],
      PatientOID: [''],
      AuthorizationOID: [''],
      AuthorizedBy: [this.emptyDictEntry],
      PrimaryCarePhysician: [this.emptyDictEntry],
      Payer: [this.emptyDictEntry],
      Dx: [this.emptyDictEntry],
      ReferredToProvider: [this.emptyDictEntry],
      ReferredToAgency: [this.emptyDictEntry],
      AuthorizationServices: this.fb.array([]),
    });
  }

  protected async loadTheData() {
    let response = await this.registrationService
      .getPatientAuthorization(this.patientOID, this.episodeOID, this.isInquiryMode)
      .toPromise();
    this.theData = response.Data;
    this.extScreenData = response.ExtScreenData;
  }

  protected assignDataFromStorage(storedData: AuthorizationStorageEntity): void {
    this.theData = storedData.theData;
    this.extScreenData = storedData.extScreenData;
    this.patient = storedData.patient;
  }

  protected async loadLocalDictionaries(): Promise<void> {
    let response = await this.dictionaryService.getDictionaries([
      DictionaryEnum.ProceduresICD9AndCPT4,
      DictionaryEnum.EncounterType,
    ]);

    const responseLookup = from(response);

    this.authorizationServiceDataDict = responseLookup
      .where((r) => r.DictNum === DictionaryEnum.ProceduresICD9AndCPT4)
      .first() as DictLookupAndLookupResults;

    this.typeOfServiceDataDict = responseLookup
      .where((r) => r.DictNum === DictionaryEnum.EncounterType)
      .first() as DictLookupAndLookupResults;
  }
}
