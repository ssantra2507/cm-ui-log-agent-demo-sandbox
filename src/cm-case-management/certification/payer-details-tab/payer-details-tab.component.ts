import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  Input,
  OnDestroy,
  OnInit,
  ViewEncapsulation,
} from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { BsModalService } from 'ngx-bootstrap/modal';
import { DictFilter, Dictionary, EncounterPayer, HCMService, PatientService } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { AbstractControl, ReactiveFormsModule, UntypedFormGroup } from '@angular/forms';
import { AuthenticationService, CoreService } from 'src/cm-services/public-api';
import { CommonModule } from '@angular/common';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { Utilities } from 'src/cm-core/classes/utilities';
import { TooltipModule } from 'ngx-bootstrap/tooltip';

@Component({
  selector: 'cm-payer-details-tab',
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  templateUrl: './payer-details-tab.component.html',
  styleUrl: './payer-details-tab.component.scss',
  imports: [CmCoreModule, CommonModule, TooltipModule, ReactiveFormsModule],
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
  public tooltipVar: boolean;
  public currentFormGroup: UntypedFormGroup = null;
  public securePayerComments: boolean = true;
  public commentOverride: boolean = false;

  constructor(
    protected modalService: BsModalService,
    protected apiHCMService: HCMService,
    protected authenticationService: AuthenticationService,
    public patientService: PatientService,
    public cdRef: ChangeDetectorRef,
    private uiControlService: UIControlComponentService,
    private coreService: CoreService,
    public utils: Utilities,
    protected elementRef: ElementRef
  ) {
    super(modalService, cdRef);
  }

  ngOnInit(): void {
    this.uiControlService?.setTemplateParams({
      showTemplateSelection: true,
      templateOrigin: Dictionary?.HCMCommentsTemplates531,
      filterTemplates: DictFilter?.CertificationPayer,
      templateFunction: 'CertificationPayer',
      inSidebar: false,
      showNewCommentLabel: true,
      id: 'CertPayerStatus',
    });
  }

  /** Get the various flags that indicate whether comments are secured */
  getSecureComments() {
    this.commentOverride = this.authenticationService?.hasFunctionOrWorklistFunctionSecurity(
      'ESCM',
      true,
      false,
      true,
      false
    );

    this.subSink.sink = this.coreService?.getSecureComment('ENCOUNTERPAYER_CERTIFICATION.PAYERCOMMENTS').subscribe({
      next: (response) => {
        this.securePayerComments = response?.Secured;
      },
      error: (err) => console.log(err),
    });
  }

  public validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }

  public formatSSN(form: AbstractControl, key: string) {
    return this.utils.formatSSN(form, key);
  }

  protected disableTooltip(selector: string) {
    let cm_TooltipElement = this.elementRef?.nativeElement?.querySelector(selector);
    this.tooltipVar = cm_TooltipElement?.offsetWidth >= cm_TooltipElement?.scrollWidth ? true : false;
  }
}
