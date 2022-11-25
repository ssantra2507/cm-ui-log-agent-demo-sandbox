import { AfterViewInit, ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { QMService, Neonatal } from 'projects/cm-midas-api';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { NeonatalStorageEntity, NeonatalTabs } from 'src/cm-model/public-api';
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
} from 'src/cm-services/public-api';

@Component({
  selector: 'cm-neonatal',
  templateUrl: './neonatal.component.html',
  styleUrls: ['./neonatal.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NeonatalComponent
  extends ModuleComponent<Neonatal, NeonatalStorageEntity>
  implements OnInit, AfterViewInit
{
  public disableCheckboxField: boolean = false;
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
      CMFunctionsTree.Neonatal,
      helpService
    );

    this.formName = 'Neonatal';
  }

  public async ngOnInit() {
    await this.beforeOnInit();
    if (this.patient?.Info?.Sex === 'F' || this?.theData?.Gender === 'F') {
      this.theForm.get('Circumcision')?.disable();
      this.theForm.updateValueAndValidity();
    }
  }

  public async saveForm() {
    this.updateModelFromForm();

    this.beforeSave();

    let userFieldsValid = await this.isUserFieldsValid();

    if (this.theForm.valid && userFieldsValid) {
      this.qmApiService.setNeoNatal({ Data: this.theData, ExtScreenData: this.extScreenData }).subscribe(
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
      this.processInvalidSave(NeonatalTabs);
    }
  }

  protected onAssignedField(fromStorage?: boolean): void {
    super.onAssignedField(fromStorage);
  }

  protected cleanUpForm(): void {}

  protected getTabReferences(): { ByField } {
    return {
      ByField: {
        TimeOfBirth: NeonatalTabs.General,
        Weight: NeonatalTabs.General,
        Tracer: NeonatalTabs.General,
        CongenitalAnomalies: NeonatalTabs.General,
        Apgar1Min: NeonatalTabs.General,
        Apgar5Min: NeonatalTabs.General,
        Apgar10Min: NeonatalTabs.General,
      },
    };
  }

  protected getDataToStore(): NeonatalStorageEntity {
    this.updateModelFromForm();

    return {
      theData: this.theData,
      extScreenData: this.extScreenData,
      patient: this.patient,
    };
  }

  protected getReactiveForm(): UntypedFormGroup {
    return this.fb.group({
      MomName: [''],
      MomEncounterId: [''],
      TimeOfBirth: ['', this.customValidators.validateTime()],
      Weight: [
        '',
        {
          validators: [this.customValidators.weightValidator(), this.customValidators.noInvalidCacheCharacters()],
          updateOn: 'blur',
        },
      ],

      TransportHospital: ['', this.emptyDictEntry],
      Disposition: ['', this.emptyDictEntry],
      Physician: ['', this.emptyDictEntry],
      CongenitalAnomalies: ['', this.customValidators.noInvalidCacheCharacters()],
      Tracer: ['', this.customValidators.noInvalidCacheCharacters()],

      Apgar1Min: ['', this.customValidators.nonNegativeNumeric()],
      Apgar5Min: ['', this.customValidators.nonNegativeNumeric()],
      Apgar10Min: ['', this.customValidators.nonNegativeNumeric()],
      Circumcision: null,
      Phototherapy: null,
      SpecialCareNursery: null,
      FeedingMethod: [''],
      EncounterOID: [''],
      PatientOID: [''],
    });
  }

  protected async loadTheData() {
    let response = await this.qmApiService
      .getNeoNatal(this.encounterOID, this.episodeOID, this.isInquiryMode)
      .toPromise();
    this.theData = response.Data;
    this.extScreenData = response.ExtScreenData;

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

  protected assignDataFromStorage(storedData: NeonatalStorageEntity): void {
    this.theData = storedData.theData;
    this.extScreenData = storedData.extScreenData;
    this.patient = storedData.patient;
  }
}
