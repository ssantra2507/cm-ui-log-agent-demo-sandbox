import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, OnInit, AfterViewInit, Output, ViewChild, inject } from '@angular/core';
import { ISymplRadioGroupOption } from '@symplr-ux/alloy-components';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CancelSignInConfirmComponent } from 'src/cm-app/app/mfa/cancel-sign-in-confirm/cancel-sign-in-confirm.component';
import { ELAService } from 'projects/cm-midas-api';
import { MFA_CODE_VALIDITY_MINUTES } from 'src/cm-app/app/mfa/mfa.constants';

/** component declarator for the MFA select-delivery-method dialog */
@Component({
  selector: 'cm-mfa-select-delivery-method',
  standalone: true,
  imports: [CmCoreModule, CancelSignInConfirmComponent],
  templateUrl: './select-delivery-method.component.html',
  styleUrl: './select-delivery-method.component.scss',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})

/** Lets the user choose where their MFA verification code should be delivered.
 * To call, instantiate a NGX-BootStrap modal reference using Utility class:
 * const modalOptions = Utilities.getModalOptions<SelectDeliveryMethodComponent>(
 *     { deliveryOptions: [...], codeValidityMinutes: 3, userKey: '...', contactValues: { email: '...' } },
 *     'select-delivery-method-dialog');
 */
export class SelectDeliveryMethodComponent extends CleanUpComponent implements OnInit, AfterViewInit {
  /** the delivery choices (e.g. masked phone/email) available to the user */
  @Input() deliveryOptions: ISymplRadioGroupOption[] = [];
  /** how long the sent code remains valid, shown in the instructional text */
  @Input() codeValidityMinutes = MFA_CODE_VALIDITY_MINUTES;
  /** platform user key passed to GenerateOtp */
  @Input() userKey = '';
  /** maps each option key to the actual (unmasked) contact value for that method */
  @Input() contactValues: Record<string, string> = {};
  /** emitted when the user clicks "Edit MFA methods" */
  @Output() editMfaMethods = new EventEmitter<void>();
  /** emitted when the user clicks "Cancel" — caller handles showing the sign-in-cancelled dialog */
  @Output() cancelRequested = new EventEmitter<void>();

  /** value of the delivery option currently selected */
  public selectedMethod: string = null;
  /** set when the user confirms a delivery method */
  public formSaved: boolean = null;
  /** set whenever the dialog closes, saved or not */
  public formClosed: boolean = null;
  /** mfaRequestId returned by GenerateOtp, read by the caller after close */
  public mfaRequestId: string = null;
  /** true while the GenerateOtp request is in flight */
  public isSending = false;
  /** true only after OTP succeeds, while this dialog closes and the next opens */
  public isTransitioning = false;
  @ViewChild('cancelDialog') cancelDialog: CancelSignInConfirmComponent;

  private elaService = inject(ELAService);
  private toastr = inject(ToastrService);

  constructor(public selectDeliveryMethodRef: BsModalRef) {
    super();
  }

  ngOnInit(): void {
    if (this.deliveryOptions.length === 1) {
      this.selectedMethod = this.deliveryOptions[0].key;
    }
  }

  ngAfterViewInit(): void {}

  /** updates the selected delivery method */
  public onDeliveryMethodChange(value: string | Event): void {
    if (value instanceof CustomEvent) {
      // sympl-radio-group fires a CustomEvent; the selected key is in detail
      this.selectedMethod = value.detail ?? null;
    } else if (value instanceof Event) {
      // native radio <input> change event
      this.selectedMethod = (value.target as HTMLInputElement)?.value ?? null;
    } else {
      this.selectedMethod = value;
    }
  }

  /** notifies the caller the user wants to manage their MFA methods */
  public onEditMfaMethods(): void {
    this.editMfaMethods.emit();
  }

  /** calls GenerateOtp then closes the dialog on success */
  public sendCode(): void {
    if (!this.selectedMethod || this.isSending) {
      return;
    }
    this.isSending = true;
    this.subSink.sink = this.elaService
      .generateOtp({
        UserKey: this.userKey,
        MfaMethod: this.selectedMethod,
        ContactValue: this.contactValues[this.selectedMethod] ?? '',
      })
      .subscribe({
        next: (response) => {
          this.mfaRequestId = response?.mfaRequestId;
          this.formSaved = true;
          this.formClosed = true;
          this.isTransitioning = true;
          this.selectDeliveryMethodRef.hide();
        },
        error: () => {
          this.isSending = false;
          this.toastr.error('Failed to send verification code. Please try again.');
        },
      });
  }

  public close(): void {
    this.cancelDialog.open();
  }

  public onCancelConfirmed(): void {
    this.cancelRequested.emit();
  }
}
