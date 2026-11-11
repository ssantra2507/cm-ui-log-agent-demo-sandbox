import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, inject, Output, Signal, ViewChild } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CancelSignInConfirmComponent } from 'src/cm-app/app/mfa/cancel-sign-in-confirm/cancel-sign-in-confirm.component';
import { MfaResendTrackingService } from 'src/cm-app/app/mfa/mfa-resend-tracking.service';

/** component declarator for the MFA code-expired dialog */
@Component({
  selector: 'cm-mfa-code-expired',
  standalone: true,
  imports: [CmCoreModule, CancelSignInConfirmComponent],
  templateUrl: './code-expired.component.html',
  styleUrl: './code-expired.component.scss',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})

/** Shown when the MFA verification code timer has expired.
 * To call, instantiate a NGX-BootStrap modal reference using Utility class:
 * const modalOptions = Utilities.getModalOptions<CodeExpiredComponent>(
 *     {},
 *     'code-expired-dialog');
 */
export class CodeExpiredComponent extends CleanUpComponent {
  /** emitted when the user clicks "Resend code" */
  @Output() resendCode = new EventEmitter<void>();
  /** emitted when the user clicks "Change delivery method" */
  @Output() changeDeliveryMethod = new EventEmitter<void>();
  /** emitted when the user confirms cancellation — caller handles showing the sign-in-cancelled dialog */
  @Output() cancelRequested = new EventEmitter<void>();

  /** set when the user confirms an action (resend) */
  public formSaved: boolean = null;
  /** set whenever the dialog closes, saved or not */
  public formClosed: boolean = null;
  @ViewChild('cancelDialog') cancelDialog: CancelSignInConfirmComponent;
  private resendTracking = inject(MfaResendTrackingService);

  /** whether the user may still request a resend (false once 5 attempts are used) */
  public get canResend(): Signal<boolean> { return this.resendTracking.canResend; }

  constructor(public codeExpiredRef: BsModalRef) {
    super();
  }

  /** emits resendCode and closes the dialog */
  public onResendCode(): void {
    if (!this.resendTracking.canResend()) return;
    this.resendTracking.increment();
    this.formSaved = true;
    this.formClosed = true;
    this.resendCode.emit();
    this.codeExpiredRef.hide();
  }

  /** notifies the caller the user wants to switch delivery method */
  public onChangeDeliveryMethod(): void {
    this.changeDeliveryMethod.emit();
  }

  public close(): void {
    this.cancelDialog.open();
  }

  public onCancelConfirmed(): void {
    this.resendTracking.reset();
    this.cancelRequested.emit();
  }
}
