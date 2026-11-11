import { TestBed } from '@angular/core/testing';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Subject, of, throwError } from 'rxjs';
import { AuthResult, AuthService, ELAService } from 'projects/cm-midas-api';
import { SelectDeliveryMethodComponent } from 'src/cm-app/app/mfa/select-delivery-method/select-delivery-method.component';
import { EnterVerificationCodeComponent } from 'src/cm-app/app/mfa/enter-verification-code/enter-verification-code.component';
import { NewVerificationCodeComponent } from 'src/cm-app/app/mfa/new-verification-code/new-verification-code.component';
import { CodeExpiredComponent } from 'src/cm-app/app/mfa/code-expired/code-expired.component';
import { SignInCancelledComponent } from 'src/cm-app/app/mfa/sign-in-cancelled/sign-in-cancelled.component';
import { MfaRegistrationComponent } from 'src/cm-app/app/mfa/mfa-registration/mfa-registration.component';
import { MfaRegistrationCompleteComponent } from 'src/cm-app/app/mfa/mfa-registration-complete/mfa-registration-complete.component';
import { MFA_CODE_EXPIRY_SECONDS, MFA_CODE_VALIDITY_MINUTES } from 'src/cm-app/app/mfa/mfa.constants';
import { AuthenticationService } from '../public-api';
import { MfaFlowService } from './mfa-flow.service';

/* eslint-disable @typescript-eslint/no-explicit-any */
describe('MfaFlowService', () => {
  let service: MfaFlowService;
  let hidden$: Subject<void>;
  let shown: { component: any; ref: any }[];
  let showMode: 'normal' | 'throw' | 'nullContent';
  let results: (AuthResult | null)[];
  let completed: boolean;

  const mockAuthenticationService = { setUserToken: jasmine.createSpy('setUserToken') };
  const mockAuthService = { completeMfaLogin: jasmine.createSpy('completeMfaLogin') };
  const mockElaService = { generateOtp: jasmine.createSpy('generateOtp') };
  const mockModalService = {
    show: jasmine.createSpy('show'),
    onHidden: null as any,
  };

  const loginResult = { Email: 'john@example.com', MfaChallengeToken: 'challenge' } as AuthResult;
  const authResult = { Token: 'tok', User: { Code: 'u1' } } as unknown as AuthResult;

  /** builds a fake modal content object with a Subject for every output the service listens to */
  const contentFor = (component: any): any => {
    if (component === SelectDeliveryMethodComponent) {
      return {
        cancelRequested: new Subject<void>(),
        formClosed: null,
        formSaved: null,
        mfaRequestId: null,
        selectedMethod: 'email',
        contactValues: { email: 'john@example.com' },
      };
    }
    if (component === EnterVerificationCodeComponent) {
      return {
        cancelRequested: new Subject<void>(),
        changeDeliveryMethod: new Subject<void>(),
        resendCode: new Subject<void>(),
        codeExpired: new Subject<void>(),
        loginComplete: new Subject<AuthResult | null>(),
      };
    }
    if (component === NewVerificationCodeComponent) {
      return {
        cancelRequested: new Subject<void>(),
        resendCode: new Subject<void>(),
        codeExpired: new Subject<void>(),
        loginComplete: new Subject<AuthResult | null>(),
      };
    }
    if (component === CodeExpiredComponent) {
      return {
        resendCode: new Subject<void>(),
        changeDeliveryMethod: new Subject<void>(),
        cancelRequested: new Subject<void>(),
      };
    }
    if (component === SignInCancelledComponent) {
      return { formClosed: null };
    }
    if (component === MfaRegistrationComponent) {
      return { saved: new Subject<string>(), cancelRequested: new Subject<void>() };
    }
    return {
      editRequested: new Subject<void>(),
      sendCodeRequested: new Subject<string>(),
      cancelled: new Subject<void>(),
    };
  };

  const last = (component: any): any => [...shown].reverse().find((s) => s.component === component)?.ref;
  const count = (component: any): number => shown.filter((s) => s.component === component).length;

  const start = (login: AuthResult = loginResult): void => {
    service.run(login).subscribe({
      next: (r) => results.push(r),
      complete: () => (completed = true),
    });
  };

  /** delivery method step finished successfully, so the verification code step is open */
  const goToEnterCode = (): void => {
    start();
    const ref = last(SelectDeliveryMethodComponent);
    ref.content.formSaved = true;
    ref.content.formClosed = true;
    ref.content.mfaRequestId = 'req-1';
    hidden$.next();
  };

  beforeEach(() => {
    hidden$ = new Subject<void>();
    shown = [];
    showMode = 'normal';
    results = [];
    completed = false;
    mockModalService.onHidden = hidden$.asObservable();
    mockModalService.show.calls.reset();
    mockModalService.show.and.callFake((component: any) => {
      if (showMode === 'throw') {
        throw new Error('show failed');
      }
      const ref = {
        content: showMode === 'nullContent' ? null : contentFor(component),
        hide: jasmine.createSpy('hide').and.callFake(() => hidden$.next()),
      };
      shown.push({ component, ref });
      return ref;
    });
    mockAuthenticationService.setUserToken.calls.reset();
    mockAuthService.completeMfaLogin.calls.reset();
    mockElaService.generateOtp.calls.reset();
    // reset the return value too, so a test that doesn't set one never inherits another test's (or undefined)
    mockElaService.generateOtp.and.returnValue(of({ mfaRequestId: 'req-default' }));

    TestBed.configureTestingModule({
      providers: [
        { provide: BsModalService, useValue: mockModalService },
        { provide: AuthenticationService, useValue: mockAuthenticationService },
        { provide: AuthService, useValue: mockAuthService },
        { provide: ELAService, useValue: mockElaService },
      ],
    });
    service = TestBed.inject(MfaFlowService);
  });

  describe('run - delivery method step', () => {
    it('should open the delivery method dialog with a masked email option', () => {
      start();
      const content = last(SelectDeliveryMethodComponent).content;
      expect(count(SelectDeliveryMethodComponent)).toBe(1);
      expect(content.deliveryOptions).toEqual([{ key: 'email', text: 'Email me at j***@example.com' }]);
      expect(content.codeValidityMinutes).toBe(MFA_CODE_VALIDITY_MINUTES);
      expect(content.userKey).toBe('john@example.com');
      expect(content.contactValues).toEqual({ email: 'john@example.com' });
    });

    it('should not mask an email whose local part is a single character', () => {
      start({ Email: 'a@example.com' } as AuthResult);
      expect(last(SelectDeliveryMethodComponent).content.deliveryOptions[0].text).toBe('Email me at a@example.com');
    });

    it('should cope with a login result that has no email', () => {
      start({} as AuthResult);
      const content = last(SelectDeliveryMethodComponent).content;
      expect(content.userKey).toBe('');
      expect(content.deliveryOptions[0].text).toBe('Email me at ');
    });

    it('should throw when the dialog has no content to subscribe to', () => {
      showMode = 'nullContent';
      expect(() => start()).toThrow();
    });

    it('should show the sign-in-cancelled dialog and finish with null when cancelled', () => {
      start();
      last(SelectDeliveryMethodComponent).content.cancelRequested.next();
      expect(last(SelectDeliveryMethodComponent).hide).toHaveBeenCalled();
      expect(count(SignInCancelledComponent)).toBe(1);
      expect(completed).toBeFalse();

      last(SignInCancelledComponent).content.formClosed = true;
      hidden$.next();
      expect(results).toEqual([null]);
      expect(completed).toBeTrue();
    });

    it('should wait for the sign-in-cancelled dialog to close before finishing', () => {
      start();
      last(SelectDeliveryMethodComponent).content.cancelRequested.next();
      hidden$.next();
      expect(completed).toBeFalse();
    });

    it('should ignore hide events until the dialog reports it is closed', () => {
      start();
      hidden$.next();
      expect(completed).toBeFalse();
      expect(count(EnterVerificationCodeComponent)).toBe(0);
    });

    it('should finish with null when the dialog closes without a saved code request', () => {
      start();
      last(SelectDeliveryMethodComponent).content.formClosed = true;
      hidden$.next();
      expect(results).toEqual([null]);
      expect(completed).toBeTrue();
    });

    it('should finish with null when the dialog saved but returned no request id', () => {
      start();
      const content = last(SelectDeliveryMethodComponent).content;
      content.formSaved = true;
      content.formClosed = true;
      hidden$.next();
      expect(results).toEqual([null]);
      expect(count(EnterVerificationCodeComponent)).toBe(0);
    });

    it('should open the verification code dialog once a code was requested', () => {
      goToEnterCode();
      const content = last(EnterVerificationCodeComponent).content;
      expect(content.maskedDestination).toBe('j***@example.com');
      expect(content.expirySeconds).toBe(MFA_CODE_EXPIRY_SECONDS);
      expect(content.mfaRequestId).toBe('req-1');
      expect(content.challengeToken).toBe('challenge');
    });

    it('should use an empty contact value when the selected method has none', () => {
      start();
      const content = last(SelectDeliveryMethodComponent).content;
      content.formSaved = true;
      content.formClosed = true;
      content.mfaRequestId = 'req-1';
      content.selectedMethod = 'sms';
      hidden$.next();
      last(EnterVerificationCodeComponent).content.resendCode.next();
      expect(mockElaService.generateOtp).toHaveBeenCalledWith({
        UserKey: '',
        MfaMethod: 'sms',
        ContactValue: '',
      });
    });

    it('should default the challenge token to null when the login result has none', () => {
      start({ Email: 'john@example.com' } as AuthResult);
      const content = last(SelectDeliveryMethodComponent).content;
      content.formSaved = true;
      content.formClosed = true;
      content.mfaRequestId = 'req-1';
      hidden$.next();
      expect(last(EnterVerificationCodeComponent).content.challengeToken).toBeNull();
    });
  });

  describe('verification code step', () => {
    it('should log and stop when the dialog fails to open', () => {
      spyOn(console, 'error');
      start();
      const content = last(SelectDeliveryMethodComponent).content;
      content.formSaved = true;
      content.formClosed = true;
      content.mfaRequestId = 'req-1';
      showMode = 'throw';
      hidden$.next();
      expect(console.error).toHaveBeenCalled();
      expect(count(EnterVerificationCodeComponent)).toBe(0);
    });

    it('should log when the dialog has no content', () => {
      spyOn(console, 'error');
      start();
      const content = last(SelectDeliveryMethodComponent).content;
      content.formSaved = true;
      content.formClosed = true;
      content.mfaRequestId = 'req-1';
      showMode = 'nullContent';
      hidden$.next();
      expect(console.error).toHaveBeenCalled();
    });

    it('should show the sign-in-cancelled dialog when cancelled', () => {
      goToEnterCode();
      last(EnterVerificationCodeComponent).content.cancelRequested.next();
      expect(count(SignInCancelledComponent)).toBe(1);
    });

    it('should return to the delivery method dialog when the method is changed', () => {
      goToEnterCode();
      last(EnterVerificationCodeComponent).content.changeDeliveryMethod.next();
      expect(count(SelectDeliveryMethodComponent)).toBe(2);
    });

    it('should open the code expired dialog when the code expires', () => {
      goToEnterCode();
      last(EnterVerificationCodeComponent).content.codeExpired.next();
      expect(count(CodeExpiredComponent)).toBe(1);
    });

    it('should store the token and emit the auth result when login completes', () => {
      goToEnterCode();
      last(EnterVerificationCodeComponent).content.loginComplete.next(authResult);
      expect(mockAuthenticationService.setUserToken).toHaveBeenCalledWith(authResult);
      expect(results).toEqual([authResult]);
      expect(completed).toBeTrue();
    });

    it('should emit null when login completes without a token', () => {
      goToEnterCode();
      last(EnterVerificationCodeComponent).content.loginComplete.next(null);
      expect(mockAuthenticationService.setUserToken).not.toHaveBeenCalled();
      expect(results).toEqual([null]);
      expect(completed).toBeTrue();
    });

    it('should emit null when the auth result has a token but no user', () => {
      goToEnterCode();
      last(EnterVerificationCodeComponent).content.loginComplete.next({ Token: 'tok' } as AuthResult);
      expect(results).toEqual([null]);
    });
  });

  describe('resend code step', () => {
    beforeEach(() => {
      goToEnterCode();
    });

    const resend = (): void => last(EnterVerificationCodeComponent).content.resendCode.next();

    it('should generate a new code and open the new verification code dialog', () => {
      mockElaService.generateOtp.and.returnValue(of({ mfaRequestId: 'req-2' }));
      resend();
      expect(mockElaService.generateOtp).toHaveBeenCalledWith({
        UserKey: 'john@example.com',
        MfaMethod: 'email',
        ContactValue: 'john@example.com',
      });
      const content = last(NewVerificationCodeComponent).content;
      expect(content.mfaRequestId).toBe('req-2');
      expect(content.maskedDestination).toBe('j***@example.com');
      expect(content.expirySeconds).toBe(MFA_CODE_EXPIRY_SECONDS);
      expect(content.challengeToken).toBe('challenge');
    });

    it('should finish with null when no request id is returned', () => {
      mockElaService.generateOtp.and.returnValue(of({}));
      resend();
      expect(results).toEqual([null]);
      expect(completed).toBeTrue();
      expect(count(NewVerificationCodeComponent)).toBe(0);
    });

    it('should finish with null when the response is empty', () => {
      mockElaService.generateOtp.and.returnValue(of(null));
      resend();
      expect(results).toEqual([null]);
    });

    it('should finish with null when generating the code fails', () => {
      mockElaService.generateOtp.and.returnValue(throwError(() => new Error('fail')));
      resend();
      expect(results).toEqual([null]);
      expect(completed).toBeTrue();
    });

    describe('new verification code dialog', () => {
      beforeEach(() => {
        mockElaService.generateOtp.and.returnValue(of({ mfaRequestId: 'req-2' }));
        resend();
      });

      it('should generate yet another code when resend is clicked again', () => {
        last(NewVerificationCodeComponent).content.resendCode.next();
        expect(count(NewVerificationCodeComponent)).toBe(2);
      });

      it('should show the sign-in-cancelled dialog when cancelled', () => {
        last(NewVerificationCodeComponent).content.cancelRequested.next();
        expect(count(SignInCancelledComponent)).toBe(1);
      });

      it('should open the code expired dialog when the code expires', () => {
        last(NewVerificationCodeComponent).content.codeExpired.next();
        expect(count(CodeExpiredComponent)).toBe(1);
      });

      it('should store the token and emit the auth result when login completes', () => {
        last(NewVerificationCodeComponent).content.loginComplete.next(authResult);
        expect(mockAuthenticationService.setUserToken).toHaveBeenCalledWith(authResult);
        expect(results).toEqual([authResult]);
        expect(completed).toBeTrue();
      });

      it('should emit null when login completes without a token', () => {
        last(NewVerificationCodeComponent).content.loginComplete.next(null);
        expect(results).toEqual([null]);
        expect(completed).toBeTrue();
      });
    });

    it('should tolerate a dialog without content', () => {
      mockElaService.generateOtp.and.returnValue(of({ mfaRequestId: 'req-2' }));
      showMode = 'nullContent';
      expect(() => resend()).not.toThrow();
      expect(results).toEqual([]);
    });
  });

  describe('code expired step', () => {
    beforeEach(() => {
      goToEnterCode();
      last(EnterVerificationCodeComponent).content.codeExpired.next();
    });

    it('should reopen the delivery method dialog on resend', () => {
      last(CodeExpiredComponent).content.resendCode.next();
      expect(count(SelectDeliveryMethodComponent)).toBe(2);
    });

    it('should hide itself and reopen the delivery method dialog when the method is changed', () => {
      last(CodeExpiredComponent).content.changeDeliveryMethod.next();
      expect(last(CodeExpiredComponent).hide).toHaveBeenCalled();
      expect(count(SelectDeliveryMethodComponent)).toBe(2);
    });

    it('should show the sign-in-cancelled dialog when cancelled', () => {
      last(CodeExpiredComponent).content.cancelRequested.next();
      expect(last(CodeExpiredComponent).hide).toHaveBeenCalled();
      expect(count(SignInCancelledComponent)).toBe(1);
    });
  });

  describe('runRegistration', () => {
    const startRegistration = (login: AuthResult = loginResult, username?: string): void => {
      const obs = username === undefined ? service.runRegistration(login) : service.runRegistration(login, username);
      obs.subscribe({
        next: (r) => results.push(r),
        complete: () => (completed = true),
      });
    };

    it('should open the registration dialog with the email and user id', () => {
      startRegistration(loginResult, 'user1');
      const content = last(MfaRegistrationComponent).content;
      expect(content.email).toBe('john@example.com');
      expect(content.userID).toBe('user1');
    });

    it('should default to an empty email and user id', () => {
      startRegistration({} as AuthResult);
      const content = last(MfaRegistrationComponent).content;
      expect(content.email).toBe('');
      expect(content.userID).toBe('');
    });

    it('should lock the email when the login email is valid', () => {
      startRegistration(loginResult, 'user1');
      expect(last(MfaRegistrationComponent).content.emailLocked).toBeTrue();
    });

    it('should not lock the email when the login email is empty or invalid', () => {
      startRegistration({ ...loginResult, Email: '' } as AuthResult, 'user1');
      expect(last(MfaRegistrationComponent).content.emailLocked).toBeFalse();
      startRegistration({ ...loginResult, Email: 'not-an-email' } as AuthResult, 'user1');
      expect(last(MfaRegistrationComponent).content.emailLocked).toBeFalse();
    });

    it('should throw when the dialog has no content to subscribe to', () => {
      showMode = 'nullContent';
      expect(() => startRegistration()).toThrow();
    });

    it('should show the sign-in-cancelled dialog when cancelled', () => {
      startRegistration();
      last(MfaRegistrationComponent).content.cancelRequested.next();
      expect(count(SignInCancelledComponent)).toBe(1);
    });

    describe('when the login email is empty', () => {
      const noEmailLogin = { ...loginResult, Email: '' } as AuthResult;

      beforeEach(() => {
        startRegistration(noEmailLogin, 'user1');
        last(MfaRegistrationComponent).content.saved.next('jane@example.com');
      });

      it('should keep Edit enabled on the complete dialog', () => {
        expect(last(MfaRegistrationCompleteComponent).content.editDisabled).toBeFalse();
      });

      it('should reopen registration editable, with the saved email and user id', () => {
        last(MfaRegistrationCompleteComponent).content.editRequested.next();
        const content = last(MfaRegistrationComponent).content;
        expect(content.email).toBe('jane@example.com');
        expect(content.emailLocked).toBeFalse();
        expect(content.userID).toBe('user1');
      });
    });

    describe('registration complete dialog', () => {
      beforeEach(() => {
        startRegistration(loginResult, 'user1');
        last(MfaRegistrationComponent).content.saved.next('jane@example.com');
      });

      it('should open with the masked saved email', () => {
        const content = last(MfaRegistrationCompleteComponent).content;
        expect(content.email).toBe('j***@example.com');
        expect(content.userKey).toBe('jane@example.com');
        expect(content.contactValue).toBe('jane@example.com');
      });

      it('should disable Edit when the login email was valid', () => {
        expect(last(MfaRegistrationCompleteComponent).content.editDisabled).toBeTrue();
      });

      it('should keep the user id when edit is requested', () => {
        last(MfaRegistrationCompleteComponent).content.editRequested.next();
        expect(last(MfaRegistrationComponent).content.userID).toBe('user1');
      });

      it('should throw when the dialog has no content to subscribe to', () => {
        showMode = 'nullContent';
        const result$ = new Subject<any>();
        expect(() => (service as any).openRegistrationComplete(loginResult, 'jane@example.com', 'j***@example.com', result$)).toThrow();
      });

      it('should reopen registration with the saved email when edit is requested', () => {
        last(MfaRegistrationCompleteComponent).content.editRequested.next();
        expect(count(MfaRegistrationComponent)).toBe(2);
        expect(last(MfaRegistrationComponent).content.email).toBe('jane@example.com');
      });

      it('should open the verification code dialog once a code was sent', () => {
        last(MfaRegistrationCompleteComponent).content.sendCodeRequested.next('req-9');
        const content = last(EnterVerificationCodeComponent).content;
        expect(content.mfaRequestId).toBe('req-9');
        expect(content.maskedDestination).toBe('j***@example.com');
      });

      it('should resend to the registered email after a code was sent', () => {
        last(MfaRegistrationCompleteComponent).content.sendCodeRequested.next('req-9');
        mockElaService.generateOtp.and.returnValue(of({ mfaRequestId: 'req-10' }));
        last(EnterVerificationCodeComponent).content.resendCode.next();
        expect(mockElaService.generateOtp).toHaveBeenCalledWith({
          UserKey: 'jane@example.com',
          MfaMethod: 'email',
          ContactValue: 'jane@example.com',
        });
      });

      it('should show the sign-in-cancelled dialog when cancelled', () => {
        last(MfaRegistrationCompleteComponent).content.cancelled.next();
        expect(count(SignInCancelledComponent)).toBe(1);
      });
    });
  });

});
