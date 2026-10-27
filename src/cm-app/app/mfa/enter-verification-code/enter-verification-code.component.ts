import { Component, CUSTOM_ELEMENTS_SCHEMA, ElementRef, EventEmitter, inject, Input, OnDestroy, OnInit, Output, Signal, ViewChild } from '@angular/core';
import { ReactiveFormsModule, UntypedFormBuilder, Validators } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { interval, Subscription } from 'rxjs';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MfaResendTrackingService } from 'src/cm-app/app/mfa/mfa-resend-tracking.service';
import { MFA_CODE_EXPIRY_SECONDS, MFA_REMEMBER_DEVICE_DAYS } from 'src/cm-app/app/mfa/mfa.constants';
import { AuthResult, AuthService, ELAService, UserLoginStatus, ValidateOtpRequest } from 'projects/cm-midas-api';

/** payload returned when the user submits a verification code */
export interface VerificationCodeSubmission {
  code: string;
  rememberDevice: boolean;
}

/** component declarator for the MFA enter-verification-code dialog */
@Component({
  selector: 'cm-mfa-enter-verification-code',
  standalone: true,
  imports: [CmCoreModule, ReactiveFormsModule],
  templateUrl: './enter-verification-code.component.html',
  styleUrl: './enter-verification-code.component.scss',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})

/** Lets the user enter the verification code sent to their chosen delivery method.
 * To call, instantiate a NGX-BootStrap modal reference using Utility class:
 * const modalOptions = Utilities.getModalOptions<EnterVerificationCodeComponent>(
 *     { maskedDestination: 'am********@hospital.com', expirySeconds: 180, challengeToken: '...' },
 *     'enter-verification-code-dialog');
 */
export class EnterVerificationCodeComponent extends CleanUpComponent implements OnInit, OnDestroy {
  /** masked phone/email the code was sent to, shown in the instructional text */
  @Input() maskedDestination = '';
  /** how long the code remains valid, drives the on-screen countdown */
  @Input() expirySeconds = MFA_CODE_EXPIRY_SECONDS;
  /** request ID returned by GenerateOtp, required for ValidateOtp */
  @Input() mfaRequestId = '';
  /** MFA challenge token from login, passed through to CompleteMfaLogin */
  @Input() challengeToken = '';
  /** set to true by the caller when OTP validation fails; shows inline error and red border */
  @Input() invalidCode = false;
  /** emitted when the user asks for the code to be resent */
  @Output() resendCode = new EventEmitter<void>();
  /** emitted when the user wants to pick a different delivery method */
  @Output() changeDeliveryMethod = new EventEmitter<void>();
  /** emitted when the countdown reaches zero — caller should open the code-expired dialog */
  @Output() codeExpired = new EventEmitter<void>();
  /** emitted when the user clicks "Cancel" — caller handles showing the sign-in-cancelled dialog */
  @Output() cancelRequested = new EventEmitter<void>();
  /** emitted after CompleteMfaLogin responds — carries the AuthResult on success, null on error */
  @Output() loginComplete = new EventEmitter<AuthResult | null>();

  /** days a device is remembered, shown in the checkbox label and tooltip */
  public readonly rememberDeviceDays = MFA_REMEMBER_DEVICE_DAYS;

  /** reactive form backing the code input and "remember this device" checkbox */
  public codeForm = this.fb.group({
    code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
    rememberDevice: [false],
  });
  /** set when the user submits a code */
  public formSaved: boolean = null;
  /** set whenever the dialog closes, saved or not */
  public formClosed: boolean = null;
  /** true only after resend is clicked, while this dialog closes and the next opens */
  public isTransitioning = false;
  /** seconds left before the current code expires, driving the countdown display */
  public secondsRemaining = 0;
  /** seconds remaining before the Resend code link becomes clickable again */
  public resendCooldownSeconds = 0;
  @ViewChild('cancelDialog') cancelDialog: ElementRef<HTMLElement & { open(): void; close(): void }>;
  private countdownSubscription: Subscription;
  private resendCooldownSubscription: Subscription;
  private elaService = inject(ELAService);
  private authService = inject(AuthService);
  private resendTracking = inject(MfaResendTrackingService);

  /** whether the user may still request a resend (false once 5 attempts are used) */
  public get canResend(): Signal<boolean> { return this.resendTracking.canResend; }

  /** true while the 30-second post-send cooldown is active */
  public get isResendOnCooldown(): boolean { return this.resendCooldownSeconds > 0; }

  constructor(public enterVerificationCodeRef: BsModalRef, private fb: UntypedFormBuilder) {
    super();
  }

  ngOnInit(): void {
    this.startCountdown();
    this.startResendCooldown();
  }

  ngOnDestroy(): void {
    this.countdownSubscription?.unsubscribe();
    this.resendCooldownSubscription?.unsubscribe();
    super.ngOnDestroy();
  }

  /** countdown formatted as mm:ss for display */
  public get formattedTimeRemaining(): string {
    const minutes = Math.floor(this.secondsRemaining / 60);
    const seconds = this.secondsRemaining % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  }

  /** the checkbox can report "on" instead of true, so normalise it to a real boolean for the API */
  private get isRememberDevice(): boolean {
    const value: unknown = this.codeForm.value.rememberDevice;
    return value === true || value === 'on';
  }

  /** the code + "remember this device" value, for the caller to submit */
  public get submission(): VerificationCodeSubmission {
    return {
      code: this.codeForm.value.code,
      rememberDevice: this.isRememberDevice,
    };
  }

  /** notifies the caller to resend the code, and restarts the local countdown */
  public onResendCode(): void {
    if (!this.resendTracking.canResend()) return;
    this.resendTracking.increment();
    this.isTransitioning = true;
    this.startResendCooldown();
    this.resendCode.emit();
    this.startCountdown();
  }

  /** notifies the caller the user wants to pick a different delivery method */
  public onChangeDeliveryMethod(): void {
    this.changeDeliveryMethod.emit();
  }

  /** validates OTP, then calls CompleteMfaLogin while keeping the modal open */
  public submitCode(): void {
    if (this.codeForm.invalid) {
      return;
    }
    this.invalidCode = false;
    const request: ValidateOtpRequest = {
      MfaRequestId: this.mfaRequestId,
      Otp: this.codeForm.value.code,
    };
    this.elaService.validateOtp(request).subscribe({
      next: (response) => {
        if (response?.StatusCode && response.StatusCode !== 200) {
          this.invalidCode = true;
        } else {
          this.authService.completeMfaLogin({ ChallengeToken: this.challengeToken, MfaRequestId: this.mfaRequestId, RememberDevice: this.isRememberDevice }).subscribe({
            next: (authResult) => {
              const status = authResult?.LoginStatusMFA;
              if (status === UserLoginStatus.OK) {
                // login fully succeeded — caller loads the authenticated user
                this.resendTracking.reset();
                this.formSaved = true;
                this.formClosed = true;
                this.enterVerificationCodeRef.hide();
                this.loginComplete.emit(authResult);
              } else if (status === UserLoginStatus.ExpiredOKToLogin) {
                // login succeeded but password is expiring — caller must show the
                // "Password About to Expire" warning (mirrors processLogin ExpiredOKToLogin branch)
                this.resendTracking.reset();
                this.formSaved = true;
                this.formClosed = true;
                this.enterVerificationCodeRef.hide();
                this.loginComplete.emit(authResult);
              } else if (status === UserLoginStatus.ExpiredMustChangePassword) {
                // login succeeded but password has expired — caller must show the
                // "Expired Password" dialog (mirrors processLogin ExpiredMustChangePassword branch)
                this.resendTracking.reset();
                this.formSaved = true;
                this.formClosed = true;
                this.enterVerificationCodeRef.hide();
                this.loginComplete.emit(authResult);
              } else {
                this.resendTracking.reset();
                this.formClosed = true;
                this.enterVerificationCodeRef.hide();
                this.loginComplete.emit(null);
              }
            },
            error: () => {
              this.resendTracking.reset();
              this.formClosed = true;
              this.enterVerificationCodeRef.hide();
              this.loginComplete.emit(null);
            },
          });
        }
      },
      error: () => {
        this.invalidCode = true;
      },
    });
  }

  public close(): void {
    this.cancelDialog.nativeElement.open();
  }

  public onCancelConfirmed(): void {
    this.resendTracking.reset();
    this.cancelRequested.emit();
  }

  public onCancelDeclined(): void {
    this.cancelDialog.nativeElement.close();
  }

  private startResendCooldown(): void {
    this.resendCooldownSubscription?.unsubscribe();
    this.resendCooldownSeconds = 30;
    this.resendCooldownSubscription = interval(1000).subscribe(() => {
      this.resendCooldownSeconds -= 1;
      if (this.resendCooldownSeconds <= 0) {
        this.resendCooldownSeconds = 0;
        this.resendCooldownSubscription.unsubscribe();
      }
    });
  }

  private startCountdown(): void {
    this.countdownSubscription?.unsubscribe();
    this.secondsRemaining = this.expirySeconds;
    this.countdownSubscription = interval(1000).subscribe(() => {
      if (this.secondsRemaining <= 0) {
        this.countdownSubscription.unsubscribe();
        return;
      }
      this.secondsRemaining -= 1;
      if (this.secondsRemaining === 0) {
        this.countdownSubscription.unsubscribe();
        this.codeExpired.emit();
      }
    });
  }

}
