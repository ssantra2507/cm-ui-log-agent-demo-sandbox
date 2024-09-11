import {
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  ViewEncapsulation,
} from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { BsModalService } from 'ngx-bootstrap/modal';
import { HCMAvoidDeniedDaysPayerInfo, HCMConcurrentReview, HCMService, PatientService } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { FormGroup, UntypedFormGroup } from '@angular/forms';
import { AuthenticationService } from 'src/cm-services/public-api';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { DepartmentComponent } from '../department/department.component';
import { PhysicianComponent } from '../physician/physician.component';
import { NonAttributedCausesComponent } from '../non-attributed-causes/non-attributed-causes.component';

@Component({
  selector: 'cm-payer-attributions-tab',
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  templateUrl: './payer-attributions-tab.component.html',
  styleUrl: './payer-attributions-tab.component.scss',
  imports: [CmCoreModule, CommonModule, DepartmentComponent, PhysicianComponent, NonAttributedCausesComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class PayerAttributionsTabComponent
  extends MidasTabPushComponent<HCMConcurrentReview>
  implements OnInit, OnDestroy, OnChanges
{
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;
  @Input() isNotEmptyForm: boolean = false;
  @Input() payersDataCount: number;
  public lookupID: string;
  currentFormGroup: UntypedFormGroup = null;
  totalNumberOfDaysNonAttributed: number;
  totalNumberOfDaysDepartment: number;
  totalNumberOfDaysPhysician: number;
  isPayersDataExist: boolean;
  patientOID;
  encounterOID;
  singlePayerData: HCMAvoidDeniedDaysPayerInfo = {} as HCMAvoidDeniedDaysPayerInfo;
  payerOnChangeTriggered = true;

  constructor(
    protected modalService: BsModalService,
    protected apiHCMService: HCMService,
    protected authenticationService: AuthenticationService,
    protected route: ActivatedRoute,
    public patientService: PatientService,
    public cdRef: ChangeDetectorRef
  ) {
    super(modalService, cdRef);
  }

  ngOnInit(): void {
    this.patientOID = Number(this.route.snapshot.paramMap.get('PatientOID'));
    this.encounterOID = Number(this.route.snapshot.paramMap.get('EncounterOID'));
    this.lookupID = this.authenticationService.getSessionId() + '.' + this.encounterOID;
    this.isPayersDataExist = this.payersDataCount > 0;
  }
  ngOnChanges(): void {
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    this.isInquiry || !this.isNotEmptyForm ? this.theForm?.disable() : this.theForm?.enable();
  }

  getPayerInfo(payerOID: number) {
    this.subSink.sink = this.apiHCMService
      .getHCMAvoidDenyDaysPayerInfo(this.encounterOID, payerOID)
      .subscribe((payerData) => {
        this.singlePayerData = payerData;
        this.theForm.get('AuthorizationNo')?.setValue(this.singlePayerData?.AuthorizationNo);
        this.theForm.get('InsuranceNo')?.setValue(this.singlePayerData?.InsuranceNo);
        this.theForm.get('PayerADDays')?.setValue(this.singlePayerData?.PayerADDays);
        this.cdRef.detectChanges();
      });
  }

  payerDataChanged(dictPayer) {
    if (dictPayer?.OID && this.payersDataCount > 0 && typeof dictPayer?.OID === 'string') {
      this.getPayerInfo(Number(dictPayer.OID));
    }
  }

  getDaysValue(value: number) {
    this.totalNumberOfDaysNonAttributed = value;
  }

  getDaysValueDepartment(value: number) {
    this.totalNumberOfDaysDepartment = value;
  }

  getDaysValuePhysician(value: number) {
    this.totalNumberOfDaysPhysician = value;
  }
}
