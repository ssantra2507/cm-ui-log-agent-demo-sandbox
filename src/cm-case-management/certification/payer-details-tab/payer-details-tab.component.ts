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
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { BsModalService } from 'ngx-bootstrap/modal';
import { EncounterPayer, HCMService, PatientService } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { UntypedFormGroup } from '@angular/forms';
import { AuthenticationService } from 'src/cm-services/public-api';
import { CommonModule } from '@angular/common';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
@Component({
  selector: 'cm-payer-details-tab',
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  templateUrl: './payer-details-tab.component.html',
  styleUrl: './payer-details-tab.component.scss',
  imports: [CmCoreModule, CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class PayerDetailsTabComponent
  extends MidasTabPushComponent<EncounterPayer>
  implements OnInit, OnDestroy, AfterViewInit
{
  @Input() theForm: UntypedFormGroup = new UntypedFormGroup({});
  @Input() isInquiry: boolean;

  public encounterID: number;
  public patientID: number;
  currentFormGroup: UntypedFormGroup = null;

  constructor(
    protected modalService: BsModalService,
    protected apiHCMService: HCMService,
    protected authenticationService: AuthenticationService,
    public patientService: PatientService,
    public cdRef: ChangeDetectorRef,
    private uiControlService: UIControlComponentService,
  ) {
    super(modalService, cdRef);
  }

  ngOnInit(): void {
    // this.uiControlService?.setTemplateParams({
    //   showTemplateSelection: true,
    //   templateOrigin: Dictionary?.HCMCertificationStatus176,
    //   filterTemplates: DictFilter?.HCMCertPayerStatus,
    //   templateFunction: 'CertificationPayer',
    //   inSidebar: false,
    //   showNewCommentLabel: true,
    //   id: 'CertPayerStatus',
    // });
  }
}
