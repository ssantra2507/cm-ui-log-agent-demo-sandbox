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
import { HCMConcurrentReview, HCMService, PatientService } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { FormGroup, UntypedFormGroup } from '@angular/forms';
import { AuthenticationService } from 'src/cm-services/public-api';
import { CommonModule } from '@angular/common';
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
  @Input() isPayersDataExist: boolean;
  @Input() theData;
  @Input() isStoreData: boolean = false;
  public lookupID: string;
  currentFormGroup: UntypedFormGroup = null;
  totalNumberOfDaysNonAttributed: number;
  totalNumberOfDaysDepartment: number;
  totalNumberOfDaysPhysician: number;

  constructor(
    protected modalService: BsModalService,
    protected apiHCMService: HCMService,
    protected authenticationService: AuthenticationService,
    public patientService: PatientService,
    public cdRef: ChangeDetectorRef
  ) {
    super(modalService, cdRef);
  }

  ngOnInit(): void {
    this.lookupID = this.authenticationService.getSessionId() + '.' + this.theData.EncounterOID;
  }
  ngOnChanges(): void {
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    this.isInquiry || !this.isNotEmptyForm ? this.theForm?.disable() : this.theForm?.enable();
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
