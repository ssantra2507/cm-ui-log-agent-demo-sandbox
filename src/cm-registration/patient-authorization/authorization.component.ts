import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { Authorization, RegistrationService } from 'projects/cm-midas-api';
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

  constructor(
    authenticationService: AuthenticationService,
    patientService: PatientService,
    fb: FormBuilder,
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

  protected cleanUpForm(): void {
    //this.clearEmpty(this.theData.AdverseReactions);
  }

  protected getTabReferences(): { ByField } {
    return {
      ByField: {
        AuthorizationNumber: AuthorizationTabs.General,
        DateAuthorized: AuthorizationTabs.General,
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

  protected getReactiveForm(): FormGroup {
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
    });
  }

  protected async loadTheData() {
    let response = await this.registrationService
      .getPatientAuthorization(this.patientOID, 0, this.isInquiryMode)
      .toPromise();
    this.theData = response.Data;
    this.extScreenData = response.ExtScreenData;
  }

  protected assignDataFromStorage(storedData: AuthorizationStorageEntity): void {
    this.theData = storedData.theData;
    this.extScreenData = storedData.extScreenData;
    this.patient = storedData.patient;
  }
}
