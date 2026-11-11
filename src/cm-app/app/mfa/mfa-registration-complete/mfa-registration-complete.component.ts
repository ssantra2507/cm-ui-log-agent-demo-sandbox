import { Component, CUSTOM_ELEMENTS_SCHEMA, DestroyRef, EventEmitter, Input, Output, ViewChild, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ToastrService } from 'ngx-toastr';
import { ELAService } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CancelSignInConfirmComponent } from 'src/cm-app/app/mfa/cancel-sign-in-confirm/cancel-sign-in-confirm.component';

@Component({
  selector: 'cm-mfa-registration-complete',
  standalone: true,
  imports: [CommonModule, CmCoreModule, CancelSignInConfirmComponent],
  templateUrl: './mfa-registration-complete.component.html',
  styleUrl: './mfa-registration-complete.component.scss',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class MfaRegistrationCompleteComponent {
  /** masked email address to display, e.g. "b**@yourcompany.com" */
  @Input() email = '';
  /** platform user key (user.Code) — passed to GenerateOtp */
  @Input() userKey = '';
  /** unmasked email address — passed as ContactValue to GenerateOtp */
  @Input() contactValue = '';

  /** true when the email was already valid at login — Edit is not allowed */
  @Input() editDisabled = false;

  /** emitted when user clicks Edit — MfaFlowService opens MfaRegistrationComponent */
  @Output() editRequested = new EventEmitter<void>();
  /** emitted with mfaRequestId on successful OTP generation — MfaFlowService opens EnterVerificationCodeComponent */
  @Output() sendCodeRequested = new EventEmitter<string>();
  /** emitted when user clicks Cancel */
  @Output() cancelled = new EventEmitter<void>();

  isSending = signal(false);
  @ViewChild('cancelDialog') cancelDialog: CancelSignInConfirmComponent;

  private destroyRef = inject(DestroyRef);
  private elaService = inject(ELAService);
  private toastr = inject(ToastrService);

  onEdit(): void {
    this.editRequested.emit();
  }

  onSendCode(): void {
    if (this.isSending()) return;
    this.isSending.set(true);
    this.elaService
      .generateOtp({
        UserKey: this.userKey,
        MfaMethod: 'email',
        ContactValue: this.contactValue,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.sendCodeRequested.emit(response?.mfaRequestId);
        },
        error: () => {
          this.isSending.set(false);
          this.toastr.error('Failed to send verification code. Please try again.');
        },
      });
  }

  onCancel(): void {
    this.cancelDialog.open();
  }

  onCancelConfirmed(): void {
    this.cancelled.emit();
  }
}
