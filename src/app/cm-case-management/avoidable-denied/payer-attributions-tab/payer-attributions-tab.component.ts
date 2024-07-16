import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  Input,
  OnDestroy,
  OnInit,
  ViewEncapsulation,
} from '@angular/core';
import { CmCoreModule } from 'src/app/cm-core/cm-core.module';
import { BsModalService } from 'ngx-bootstrap/modal';
import { HCMConcurrentReview, HCMService, PatientService } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/app/cm-core/classes/tab-push-component';
import { FormGroup, UntypedFormGroup } from '@angular/forms';
import { AuthenticationService } from 'src/app/cm-services/public-api';
import { CommonModule } from '@angular/common';
@Component({
  selector: 'cm-payer-attributions-tab',
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  templateUrl: './payer-attributions-tab.component.html',
  styleUrl: './payer-attributions-tab.component.scss',
  imports: [CmCoreModule, CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class PayerAttributionsTabComponent
  extends MidasTabPushComponent<HCMConcurrentReview>
  implements OnInit, OnDestroy, AfterViewInit
{
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;

  public encounterID: number;
  public patientID: number;
  currentFormGroup: UntypedFormGroup = null;

  constructor(
    protected modalService: BsModalService,
    protected apiHCMService: HCMService,
    protected authenticationService: AuthenticationService,
    public patientService: PatientService,
    public cdRef: ChangeDetectorRef
  ) {
    super(modalService, cdRef);
  }
}
