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
  ChangeDetectionStrategy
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
import { delay, filter, Subscription, tap } from 'rxjs';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';

@Component({
  selector: 'cm-payer-details-tab',
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  templateUrl: './payer-details-tab.component.html',
  styleUrl: './payer-details-tab.component.scss',
  imports: [CmCoreModule, CommonModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class PayerDetailsTabComponent
  extends MidasTabPushComponent<EncounterPayer>
  implements OnInit, OnDestroy, AfterViewInit, OnChanges
{
  @Input() theForm: UntypedFormGroup;
  @Input() isInquiry: boolean;
  @Input() readonlyFields: boolean;
  @Input() theTotalCertDaysCount: number;
  @Input() isDuplicatePayer: () => boolean;
  @Output() deletePayer = new EventEmitter();
  @Output() duplicatePayerDetected = new EventEmitter<boolean>();
  @Input() selectedPayerIndex: number;
  public encounterID: number;
  public patientID: number;
  public tooltipVar: boolean;
  public currentFormGroup: UntypedFormGroup = null;
  public securePayerComments: boolean = true;
  public commentOverride: boolean = false;
  public isTabDevice: boolean;
  public asterisksMessage: string;
  private payerStatusSubscription: Subscription;
  public spellCheckerInit = false;
  public hasDuplicatePayer: boolean = false;
  public refreshPayerComment: boolean = true;
  public visiblePayer: boolean = true;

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
    private cmCaseManagementService: CmCaseManagementService
  ) {
    super(modalService, cdRef);
  }

  ngOnInit(): void {
    this.isTabDevice = isIOSDevice();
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
    this.getTabInfo();
  }
  ngOnChanges(changes: SimpleChanges): void {
    if (changes.theForm && changes.theForm.previousValue) {
      this.payerStatusValidation();
    }
    if (changes.selectedPayerIndex?.previousValue !== changes.selectedPayerIndex?.currentValue) {
      this.refreshPayerComment = false;
      setTimeout(() => {
        this.refreshPayerComment = true;
      });
    }
  }
  ngOnDestroy(): void {
    this.payerStatusSubscription?.unsubscribe();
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
  public payerStatusValidation(): void {
    this.payerStatusSubscription?.unsubscribe();

    this.payerStatusSubscription = this.theForm.get('PayerStatus').valueChanges.subscribe(() => {
      const hasDuplicate = this.isDuplicatePayer();
      this.hasDuplicatePayer = hasDuplicate;
      this.duplicatePayerDetected.emit(hasDuplicate);
    });
  }
  public validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }

  public formatSSN(form: AbstractControl, key: string) {
    return this.utils.formatSSN(form, key);
  }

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

  public commentValueChange() {
    if (!this.spellCheckerInit) {
      Utilities.refreshKeyotiControls();
      this.spellCheckerInit = true;
    }
  }

  public setPayerCommentTemplate() {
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
  private getTabInfo(): void {
    this.subSink.sink = this.cmCaseManagementService
      .getIsTabSwitched()
      .pipe(
        filter((value) => value === 'Payer details'),
        tap(() => {
          this.visiblePayer = false;
        }),
        delay(0)
      )
      .subscribe(() => {
        this.visiblePayer = true;
        this.setPayerCommentTemplate();
      });
  }
}
