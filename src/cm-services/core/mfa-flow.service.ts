import { Injectable, inject } from '@angular/core';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { Observable, Subject } from 'rxjs';
import { filter, take } from 'rxjs/operators';
import { AuthResult, AuthService } from 'projects/cm-midas-api';
import { ELAService } from 'projects/cm-midas-api';
import { ISymplRadioGroupOption } from '@symplr-ux/alloy-components';
import { Utilities } from 'src/cm-core/classes/utilities';
import { SelectDeliveryMethodComponent } from 'src/cm-app/app/mfa/select-delivery-method/select-delivery-method.component';
import { EnterVerificationCodeComponent } from 'src/cm-app/app/mfa/enter-verification-code/enter-verification-code.component';
import { NewVerificationCodeComponent } from 'src/cm-app/app/mfa/new-verification-code/new-verification-code.component';
import { CodeExpiredComponent } from 'src/cm-app/app/mfa/code-expired/code-expired.component';
import { SignInCancelledComponent } from 'src/cm-app/app/mfa/sign-in-cancelled/sign-in-cancelled.component';
import { MfaRegistrationComponent } from 'src/cm-app/app/mfa/mfa-registration/mfa-registration.component';
import { MfaRegistrationCompleteComponent } from 'src/cm-app/app/mfa/mfa-registration-complete/mfa-registration-complete.component';
import { MFA_CODE_EXPIRY_SECONDS, MFA_CODE_VALIDITY_MINUTES } from 'src/cm-app/app/mfa/mfa.constants';
import { AuthenticationService } from '../public-api';
import { isValidEmail } from './email-validation';

/** Orchestrates the multi-step MFA flow: delivery-method selection → OTP entry. */
@Injectable({ providedIn: 'root' })
export class MfaFlowService {
  private modalService = inject(BsModalService);
  private authenticationService = inject(AuthenticationService);
  private authService = inject(AuthService);
  private elaService = inject(ELAService);

  // State carried across the MFA steps — in memory only, cleared on page refresh.
  private challengeToken: string = null;
  private currentMfaRequestId: string = null;
  private deliveryMethod: string = null;
  private contactValue: string = null;

  /** Opens the MFA flow and emits the AuthResult on success (LoginStatusMFA carries the status), or null if cancelled/error. */
  run(loginResult: AuthResult): Observable<AuthResult | null> {
    const result$ = new Subject<AuthResult | null>();
    this.challengeToken = loginResult.MfaChallengeToken ?? null;
    this.openDeliveryMethod(loginResult, result$);
    return result$.asObservable();
  }

  /** Opens the MFA registration flow (first-time setup) and emits the AuthResult on success (LoginStatusMFA carries the status), or null if cancelled. */
  runRegistration(loginResult: AuthResult, loginUsername: string = ''): Observable<AuthResult | null> {
    const result$ = new Subject<AuthResult | null>();
    this.challengeToken = loginResult.MfaChallengeToken ?? null;
    this.openRegistration(loginResult, result$, undefined, loginUsername);
    return result$.asObservable();
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private openDeliveryMethod(loginResult: AuthResult, result$: Subject<any>): void {
    const email = loginResult.Email ?? '';
    const maskedEmail = this.maskEmail(email);
    const deliveryOptions: ISymplRadioGroupOption[] = [{ key: 'email', text: `Email me at ${maskedEmail}` }];
    const contactValues: Record<string, string> = { email };

    const modalOptions = Utilities.getModalOptions<SelectDeliveryMethodComponent>(
      { deliveryOptions, codeValidityMinutes: MFA_CODE_VALIDITY_MINUTES, userKey: email, contactValues },
      'mfa-delivery-method-modal modal-dialog-centered'
    );
    modalOptions.ignoreBackdropClick = true;
    const deliveryRef = this.modalService.show(SelectDeliveryMethodComponent, modalOptions);
    if (deliveryRef.content) {
      deliveryRef.content.deliveryOptions = deliveryOptions;
      deliveryRef.content.codeValidityMinutes = MFA_CODE_VALIDITY_MINUTES;
      deliveryRef.content.userKey = email;
      deliveryRef.content.contactValues = contactValues;
    }

    deliveryRef.content.cancelRequested.pipe(take(1)).subscribe(() => {
      this.hideAndThen(deliveryRef, () => this.openSignInCancelled(result$));
    });

    this.modalService.onHidden
      .pipe(
        filter(() => !!deliveryRef.content?.formClosed),
        take(1)
      )
      .subscribe(() => {
        if (deliveryRef.content?.formSaved && deliveryRef.content?.mfaRequestId) {
          this.currentMfaRequestId = deliveryRef.content.mfaRequestId;
          this.deliveryMethod = deliveryRef.content.selectedMethod;
          this.contactValue = deliveryRef.content.contactValues[this.deliveryMethod] ?? '';
          this.openEnterVerificationCode(loginResult, maskedEmail, this.currentMfaRequestId, result$);
        } else {
          result$.next(null);
          result$.complete();
        }
      });
  }

  private openEnterVerificationCode(
    loginResult: AuthResult,
    maskedDestination: string,
    mfaRequestId: string,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    result$: Subject<any>
  ): void {
    const modalOptions = Utilities.getModalOptions<EnterVerificationCodeComponent>(
      { maskedDestination, expirySeconds: MFA_CODE_EXPIRY_SECONDS, mfaRequestId, challengeToken: this.challengeToken },
      'enter-verification-code-modal modal-dialog-centered'
    );
    modalOptions.ignoreBackdropClick = true;

    let verificationRef: BsModalRef;
    try {
      verificationRef = this.modalService.show(EnterVerificationCodeComponent, modalOptions);
    } catch (e) {
      console.error('[MFA-SVC] EVC: show() THREW —', e);
      return;
    }

    const evcContent = verificationRef.content as EnterVerificationCodeComponent;

    if (evcContent) {
      evcContent.maskedDestination = maskedDestination;
      evcContent.expirySeconds = MFA_CODE_EXPIRY_SECONDS;
      evcContent.mfaRequestId = mfaRequestId;
      evcContent.challengeToken = this.challengeToken;
    } else {
      console.error('[MFA-SVC] EVC: evcContent is null — subscriptions will NOT fire (resendCode, loginComplete, etc.)');
    }

    evcContent?.cancelRequested.pipe(take(1)).subscribe(() => {
      this.hideAndThen(verificationRef, () => this.openSignInCancelled(result$));
    });

    evcContent?.changeDeliveryMethod.pipe(take(1)).subscribe(() => {
      this.hideAndThen(verificationRef, () => this.openDeliveryMethod(loginResult, result$));
    });

    evcContent?.resendCode.pipe(take(1)).subscribe(() => {
      this.hideAndThen(verificationRef, () => this.openNewVerificationCode(loginResult, maskedDestination, result$));
    });

    evcContent?.codeExpired.pipe(take(1)).subscribe(() => {
      this.hideAndThen(verificationRef, () => this.openCodeExpired(loginResult, result$));
    });

    evcContent?.loginComplete.pipe(take(1)).subscribe((authResult) => {
      if (authResult?.Token && authResult?.User) {
        this.authenticationService.setUserToken(authResult);
        result$.next(authResult);
      } else {
        result$.next(null);
      }
      result$.complete();
    });
  }

  private openNewVerificationCode(
    loginResult: AuthResult,
    maskedDestination: string,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    result$: Subject<any>
  ): void {
    // Generate a fresh OTP before opening the resend confirmation screen.
    this.elaService.generateOtp({
      UserKey: this.contactValue,
      MfaMethod: this.deliveryMethod,
      ContactValue: this.contactValue,
    }).pipe(take(1)).subscribe({
      next: (response) => {
        const newMfaRequestId = response?.mfaRequestId;
        if (!newMfaRequestId) {
          result$.next(null);
          result$.complete();
          return;
        }
        this.currentMfaRequestId = newMfaRequestId;

        const modalOptions = Utilities.getModalOptions<NewVerificationCodeComponent>(
          { maskedDestination, expirySeconds: MFA_CODE_EXPIRY_SECONDS, mfaRequestId: newMfaRequestId, challengeToken: this.challengeToken },
          'new-verification-code-modal modal-dialog-centered'
        );
        modalOptions.ignoreBackdropClick = true;
        const newCodeRef = this.modalService.show(NewVerificationCodeComponent, modalOptions);
        const newCodeContent = newCodeRef.content;
        if (newCodeContent) {
          newCodeContent.maskedDestination = maskedDestination;
          newCodeContent.expirySeconds = MFA_CODE_EXPIRY_SECONDS;
          newCodeContent.mfaRequestId = newMfaRequestId;
          newCodeContent.challengeToken = this.challengeToken;
        }

        newCodeContent?.resendCode.pipe(take(1)).subscribe(() => {
          this.hideAndThen(newCodeRef, () => this.openNewVerificationCode(loginResult, maskedDestination, result$));
        });

        newCodeContent?.cancelRequested.pipe(take(1)).subscribe(() => {
          this.hideAndThen(newCodeRef, () => this.openSignInCancelled(result$));
        });

        newCodeContent?.codeExpired.pipe(take(1)).subscribe(() => {
          this.hideAndThen(newCodeRef, () => this.openCodeExpired(loginResult, result$));
        });

        newCodeContent?.loginComplete.pipe(take(1)).subscribe((authResult) => {
          if (authResult?.Token && authResult?.User) {
            this.authenticationService.setUserToken(authResult);
            result$.next(authResult);
          } else {
            result$.next(null);
          }
          result$.complete();
        });
      },
      error: () => {
        result$.next(null);
        result$.complete();
      },
    });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private openCodeExpired(loginResult: AuthResult, result$: Subject<any>): void {
    const modalOptions = Utilities.getModalOptions<CodeExpiredComponent>({}, 'code-expired-modal modal-dialog-centered');
    modalOptions.ignoreBackdropClick = true;
    const expiredRef = this.modalService.show(CodeExpiredComponent, modalOptions);

    // "Resend code" — go back to delivery method so a fresh OTP is generated
    expiredRef.content.resendCode.pipe(take(1)).subscribe(() => {
      this.openDeliveryMethod(loginResult, result$);
    });

    // "Change delivery method" — service hides the modal (component does not)
    expiredRef.content.changeDeliveryMethod.pipe(take(1)).subscribe(() => {
      this.hideAndThen(expiredRef, () => this.openDeliveryMethod(loginResult, result$));
    });

    expiredRef.content.cancelRequested.pipe(take(1)).subscribe(() => {
      this.hideAndThen(expiredRef, () => this.openSignInCancelled(result$));
    });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private openSignInCancelled(result$: Subject<any>): void {
    const modalOptions = Utilities.getModalOptions<SignInCancelledComponent>({}, 'sign-in-cancelled-modal modal-dialog-centered');
    modalOptions.ignoreBackdropClick = true;
    const cancelledRef = this.modalService.show(SignInCancelledComponent, modalOptions);

    this.modalService.onHidden
      .pipe(
        filter(() => !!cancelledRef.content?.formClosed),
        take(1)
      )
      .subscribe(() => {
        result$.next(null);
        result$.complete();
      });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private openRegistration(loginResult: AuthResult, result$: Subject<any>, emailOverride?: string, loginUsername: string = ''): void {
    const email = emailOverride ?? loginResult.Email ?? '';
    const userID = loginUsername;
    // only an email that was already valid at login is locked; one the user just typed stays editable
    const emailLocked = isValidEmail(loginResult.Email);
    const modalOptions = Utilities.getModalOptions<MfaRegistrationComponent>(
      { email, userID, emailLocked },
      'mfa-registration-modal modal-dialog-centered'
    );
    modalOptions.ignoreBackdropClick = true;
    const registrationRef = this.modalService.show(MfaRegistrationComponent, modalOptions);
    if (registrationRef.content) {
      registrationRef.content.email = email;
      registrationRef.content.userID = userID;
      registrationRef.content.emailLocked = emailLocked;
    }
    registrationRef.content.saved.pipe(take(1)).subscribe((savedEmail: string) => {
      this.hideAndThen(registrationRef, () => this.openRegistrationComplete(loginResult, savedEmail, this.maskEmail(savedEmail), result$, loginUsername));
    });
    registrationRef.content.cancelRequested.pipe(take(1)).subscribe(() => {
      this.hideAndThen(registrationRef, () => this.openSignInCancelled(result$));
    });
  }

  private openRegistrationComplete(
    loginResult: AuthResult,
    contactValue: string,
    maskedEmail: string,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    result$: Subject<any>,
    loginUsername: string = ''
  ): void {
    const userKey = contactValue;
    const editDisabled = isValidEmail(loginResult.Email);

    const modalOptions = Utilities.getModalOptions<MfaRegistrationCompleteComponent>(
      { email: maskedEmail, userKey, contactValue, editDisabled },
      'mfa-registration-complete-modal modal-dialog-centered'
    );
    modalOptions.ignoreBackdropClick = true;
    const completeRef = this.modalService.show(MfaRegistrationCompleteComponent, modalOptions);
    if (completeRef.content) {
      completeRef.content.email = maskedEmail;
      completeRef.content.userKey = userKey;
      completeRef.content.contactValue = contactValue;
      completeRef.content.editDisabled = editDisabled;
    }

    completeRef.content.editRequested.pipe(take(1)).subscribe(() => {
      this.hideAndThen(completeRef, () => this.openRegistration(loginResult, result$, contactValue, loginUsername));
    });

    completeRef.content.sendCodeRequested.pipe(take(1)).subscribe((mfaRequestId: string) => {
      this.currentMfaRequestId = mfaRequestId;
      this.deliveryMethod = 'email';
      this.contactValue = contactValue;
      this.hideAndThen(completeRef, () => this.openEnterVerificationCode(loginResult, maskedEmail, mfaRequestId, result$));
    });

    completeRef.content.cancelled.pipe(take(1)).subscribe(() => {
      this.hideAndThen(completeRef, () => this.openSignInCancelled(result$));
    });
  }

  /** Exchange the challenge token + validated OTP request ID for the full auth token. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  /*private completeMfaLogin(result$: Subject<any>): void {
    this.authService.completeMfaLogin(this.challengeToken, this.currentMfaRequestId)
      .pipe(take(1))
      .subscribe({
        next: (authResult) => {
          if (authResult?.Token && authResult?.User) {
            this.authenticationService.setUserToken(authResult);
            result$.next(authResult.User as MidasUser);
          } else {
            result$.next(null);
          }
          result$.complete();
        },
        error: () => {
          result$.next(null);
          result$.complete();
        },
      });
  }*/

  /** Hides a modal and calls `next` only after the hide animation completes. */
  private hideAndThen(ref: BsModalRef, next: () => void): void {
    this.modalService.onHidden.pipe(take(1)).subscribe(() => next());
    ref.hide();
  }

  private maskEmail(email: string): string {
    const atIndex = email.indexOf('@');
    if (atIndex <= 1) return email;
    return `${email[0]}${'*'.repeat(atIndex - 1)}${email.slice(atIndex)}`;
  }
}
