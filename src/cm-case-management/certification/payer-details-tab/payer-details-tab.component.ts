import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  SimpleChanges,
  ViewEncapsulation,
} from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { BsModalService } from 'ngx-bootstrap/modal';
import { DictFilter, Dictionary, EncounterPayer, HCMService, PatientService } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { AbstractControl, UntypedFormGroup } from '@angular/forms';
import { AuthenticationService, CoreService } from 'src/cm-services/public-api';
import { CommonModule } from '@angular/common';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { isIOSDevice, Utilities } from 'src/cm-core/classes/utilities';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { constantRDE } from 'src/cm-core/classes/constant';
import { Subscription } from 'rxjs';
import { CertificationComponent } from '../certification.component';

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
  implements OnInit, OnDestroy, AfterViewInit, OnChanges
{
  @Input() theForm: UntypedFormGroup;
  @Input() isInquiry: boolean;
  @Input() theTotalCertDaysCount: number;
  @Output() deletePayer = new EventEmitter();

  public encounterID: number;
  public patientID: number;
  public tooltipVar: boolean;
  public currentFormGroup: UntypedFormGroup = null;
  public securePayerComments: boolean = true;
  public commentOverride: boolean = false;
  public isTabDevice: boolean;
  public asterisksMessage: string;
  private payerStatusSubscription: Subscription;

  constructor(
    protected modalService: BsModalService,
    protected apiHCMService: HCMService,
    protected authenticationService: AuthenticationService,
    public patientService: PatientService,
    public cdRef: ChangeDetectorRef,
    private uiControlService: UIControlComponentService,
    private coreService: CoreService,
    public utils: Utilities,
    protected elementRef: ElementRef,
    public certificationService: CertificationComponent
  ) {
    super(modalService, cdRef);
  }

  ngOnInit(): void {
    this.isTabDevice = isIOSDevice() ?? false;
    this.getSecureComments();
    this.uiControlService?.setTemplateParams({
      showTemplateSelection: true,
      templateOrigin: Dictionary?.HCMCommentsTemplates531,
      filterTemplates: DictFilter?.CertificationPayer,
      templateFunction: 'CertificationPayer',
      inSidebar: false,
      showNewCommentLabel: true,
      id: 'CertPayerStatus',
    });
    this.asterisksMessage = constantRDE.asterisksMessage;
    this.payerStatusValidation();
  }
  ngOnChanges(changes: SimpleChanges): void {
    if (changes.theForm && changes.theForm.currentValue) {
      this.payerStatusValidation();
    }
  }
  ngOnDestroy(): void {
    if (this.payerStatusSubscription) {
      this.payerStatusSubscription.unsubscribe();
    }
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

  /**Duplicate payer validation */
  private payerStatusValidation(): void {
    const currentPayerStatus = this.theForm.get('PayerStatus').value;

    // Unsubscribe from the previous subscription if it exists
    if (this.payerStatusSubscription) {
      this.payerStatusSubscription.unsubscribe();
    }

    this.payerStatusSubscription = this.theForm.get('PayerStatus').valueChanges.subscribe((value) => {
      const payerType = value.Name;
      if (['PRINCIPAL', 'SECONDARY'].includes(payerType)) {
        if (currentPayerStatus.Name !== payerType && this.isDuplicatePayer(payerType)) {
          this.payerStatusValidationWarning(
            'Warning',
            `There must be a single ${payerType.toLowerCase()} payer. Please identify one payer as ${payerType.toLowerCase()} payer before saving`,
            MessageIcon.error
          );
        }
      }
    });
  }
  public validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }

  public formatSSN(form: AbstractControl, key: string) {
    return this.utils.formatSSN(form, key);
  }
  /**Payer status Warning if duplicate payer i.e Principal/Secondary */
  public payerStatusValidationWarning(titleText: string, messageText: string, iconType: MessageIcon) {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: titleText,
        message: messageText,
        icon: iconType,
        responseButtons: [
          {
            text: 'Discard Changes',
            value: 'discard',
            buttonType: MessageButtonType.primary,
            action: MessageAction.save,
          },
        ],
      },
      'message-dialog'
    );
    this.messageRef = this.modalService.show(MessageComponent, modalOptions);
    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      if (this.messageRef?.content?.formclosed) {
        if (this.messageRef?.content?.value === 'discard') {
          this.theForm.get('PayerStatus').setValue({
            OID: '',
            Code: '',
            Name: '',
          });
        }
        finishedSubscriber.unsubscribe();
      }
    });
  }

  /**check for duplicate Principal/Secondary Payer*/
  public isDuplicatePayer(type: string) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.certificationService?.theForm?.value?.Certification.some((data) => data?.PayerStatus?.Name === type);
  }
  /** Delete payer) */
  public deletePayerFromList() {
    let delMsg = 'Are you sure want to delete this payer and all its certifications?';
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Delete Payer',
        message: delMsg,
        icon: MessageIcon?.warning,
        responseButtons: [
          { text: 'Go back', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          {
            text: 'Delete payer & certifications',
            value: 'Delete',
            buttonType: MessageButtonType.primary,
            action: MessageAction.save,
          },
        ],
      },
      'message-dialog'
    );
    this.messageRef = this.modalService.show(MessageComponent, modalOptions);

    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      if (this.messageRef?.content?.formclosed) {
        if (this.messageRef?.content?.value === 'Delete') this.deletePayer.emit();
        finishedSubscriber.unsubscribe();
      }
    });
  }
}
