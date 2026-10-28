import { ComponentFixture, discardPeriodicTasks, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { of, throwError } from 'rxjs';
import { AuthResult, AuthService, ELAService, UserLoginStatus } from 'projects/cm-midas-api';
import { MfaResendTrackingService } from '../mfa-resend-tracking.service';

import { EnterVerificationCodeComponent } from './enter-verification-code.component';

describe('EnterVerificationCodeComponent', () => {
  let component: EnterVerificationCodeComponent;
  let fixture: ComponentFixture<EnterVerificationCodeComponent>;
  let resendTracking: MfaResendTrackingService;

  const mockModalRef = {
    hide: jasmine.createSpy('hide'),
  };
  const mockElaService = {
    validateOtp: jasmine.createSpy('validateOtp'),
  };
  const mockAuthService = {
    completeMfaLogin: jasmine.createSpy('completeMfaLogin'),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EnterVerificationCodeComponent, ReactiveFormsModule],
      providers: [
        { provide: BsModalRef, useValue: mockModalRef },
        { provide: ELAService, useValue: mockElaService },
        { provide: AuthService, useValue: mockAuthService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(EnterVerificationCodeComponent);
    component = fixture.componentInstance;
    resendTracking = TestBed.inject(MfaResendTrackingService);
    resendTracking.reset();

    mockModalRef.hide.calls.reset();
    mockElaService.validateOtp.calls.reset();
    mockAuthService.completeMfaLogin.calls.reset();
  });

  afterEach(() => {
    component.ngOnDestroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('countdown', () => {
    it('should initialize secondsRemaining to expirySeconds on init', fakeAsync(() => {
      component.expirySeconds = 120;
      component.ngOnInit();
      expect(component.secondsRemaining).toBe(120);
      expect(component.formattedTimeRemaining).toBe('2:00');
      discardPeriodicTasks();
    }));

    it('should count down by one second on each tick', fakeAsync(() => {
      component.expirySeconds = 5;
      component.ngOnInit();
      tick(1000);
      expect(component.secondsRemaining).toBe(4);
      tick(1000);
      expect(component.secondsRemaining).toBe(3);
      discardPeriodicTasks();
    }));

    it('should emit codeExpired once when the countdown reaches zero', fakeAsync(() => {
      component.expirySeconds = 2;
      spyOn(component.codeExpired, 'emit');
      component.ngOnInit();
      tick(2000);
      expect(component.secondsRemaining).toBe(0);
      expect(component.codeExpired.emit).toHaveBeenCalledTimes(1);
      tick(3000);
      expect(component.codeExpired.emit).toHaveBeenCalledTimes(1);
      discardPeriodicTasks();
    }));

    it('should stop without emitting when started with zero seconds', fakeAsync(() => {
      component.expirySeconds = 0;
      spyOn(component.codeExpired, 'emit');
      component.ngOnInit();
      tick(1000);
      expect(component.secondsRemaining).toBe(0);
      expect(component.codeExpired.emit).not.toHaveBeenCalled();
      discardPeriodicTasks();
    }));

    it('should restart the countdown when resend code is triggered', fakeAsync(() => {
      component.expirySeconds = 5;
      component.ngOnInit();
      tick(3000);
      expect(component.secondsRemaining).toBe(2);
      component.onResendCode();
      expect(component.secondsRemaining).toBe(5);
      discardPeriodicTasks();
    }));
  });

  describe('resend cooldown', () => {
    it('should be active after init and clear after 30 seconds', fakeAsync(() => {
      component.ngOnInit();
      expect(component.resendCooldownSeconds).toBe(30);
      expect(component.isResendOnCooldown).toBeTrue();
      tick(29000);
      expect(component.isResendOnCooldown).toBeTrue();
      tick(1000);
      expect(component.resendCooldownSeconds).toBe(0);
      expect(component.isResendOnCooldown).toBeFalse();
      discardPeriodicTasks();
    }));
  });

  describe('getters', () => {
    it('should expose the resend tracking canResend signal', () => {
      expect(component.canResend()).toBeTrue();
      for (let i = 0; i < MfaResendTrackingService.MAX_RESEND_ATTEMPTS; i++) {
        resendTracking.increment();
      }
      expect(component.canResend()).toBeFalse();
    });

    it('should return the code and rememberDevice values as the submission', () => {
      component.codeForm.patchValue({ code: '123456', rememberDevice: true });
      expect(component.submission).toEqual({ code: '123456', rememberDevice: true });
    });
  });

  describe('onResendCode', () => {
    it('should emit resendCode, increment the attempts and mark the dialog transitioning', fakeAsync(() => {
      component.ngOnInit();
      spyOn(component.resendCode, 'emit');
      component.onResendCode();
      expect(component.resendCode.emit).toHaveBeenCalled();
      expect(resendTracking.resendCount()).toBe(1);
      expect(component.isTransitioning).toBeTrue();
      expect(component.resendCooldownSeconds).toBe(30);
      discardPeriodicTasks();
    }));

    it('should do nothing once the resend limit is reached', fakeAsync(() => {
      component.ngOnInit();
      for (let i = 0; i < MfaResendTrackingService.MAX_RESEND_ATTEMPTS; i++) {
        resendTracking.increment();
      }
      spyOn(component.resendCode, 'emit');
      component.onResendCode();
      expect(component.resendCode.emit).not.toHaveBeenCalled();
      expect(component.isTransitioning).toBeFalse();
      discardPeriodicTasks();
    }));
  });

  describe('onChangeDeliveryMethod', () => {
    it('should emit changeDeliveryMethod', () => {
      spyOn(component.changeDeliveryMethod, 'emit');
      component.onChangeDeliveryMethod();
      expect(component.changeDeliveryMethod.emit).toHaveBeenCalled();
    });
  });

  describe('submitCode', () => {
    const validCode = () => component.codeForm.get('code').setValue('123456');

    it('should not call the API when the code is empty', fakeAsync(() => {
      component.ngOnInit();
      component.submitCode();
      expect(component.formSaved).toBeNull();
      expect(mockElaService.validateOtp).not.toHaveBeenCalled();
      expect(mockModalRef.hide).not.toHaveBeenCalled();
      discardPeriodicTasks();
    }));

    it('should flag an invalid code when OTP validation returns a non-200 status', () => {
      mockElaService.validateOtp.and.returnValue(of({ StatusCode: 400 }));
      validCode();
      component.submitCode();
      expect(component.invalidCode).toBeTrue();
      expect(mockAuthService.completeMfaLogin).not.toHaveBeenCalled();
      expect(mockModalRef.hide).not.toHaveBeenCalled();
    });

    it('should flag an invalid code when the OTP call errors', () => {
      mockElaService.validateOtp.and.returnValue(throwError(() => new Error('fail')));
      validCode();
      component.submitCode();
      expect(component.invalidCode).toBeTrue();
      expect(mockAuthService.completeMfaLogin).not.toHaveBeenCalled();
    });

    [UserLoginStatus.OK, UserLoginStatus.ExpiredOKToLogin, UserLoginStatus.ExpiredMustChangePassword].forEach((status) => {
      it(`should save, hide and emit the auth result when the login status is ${status}`, () => {
        const authResult = { LoginStatusMFA: status } as AuthResult;
        mockElaService.validateOtp.and.returnValue(of({}));
        mockAuthService.completeMfaLogin.and.returnValue(of(authResult));
        resendTracking.increment();
        spyOn(component.loginComplete, 'emit');
        component.challengeToken = 'challenge';
        component.mfaRequestId = 'req-1';
        validCode();
        component.submitCode();
        expect(mockElaService.validateOtp).toHaveBeenCalledWith({ MfaRequestId: 'req-1', Otp: '123456' });
        expect(mockAuthService.completeMfaLogin).toHaveBeenCalledWith({ ChallengeToken: 'challenge', MfaRequestId: 'req-1', RememberDevice: false });
        expect(component.formSaved).toBeTrue();
        expect(component.formClosed).toBeTrue();
        expect(mockModalRef.hide).toHaveBeenCalled();
        expect(component.loginComplete.emit).toHaveBeenCalledWith(authResult);
        expect(resendTracking.resendCount()).toBe(0);
      });
    });

    [true, false].forEach((checked) => {
      it(`should pass RememberDevice=${checked} to completeMfaLogin when the checkbox emits symplvalue ${checked}`, fakeAsync(() => {
        mockElaService.validateOtp.and.returnValue(of({}));
        mockAuthService.completeMfaLogin.and.returnValue(of({ LoginStatusMFA: UserLoginStatus.OK } as AuthResult));
        component.challengeToken = 'challenge';
        component.mfaRequestId = 'req-1';
        fixture.detectChanges();
        const checkBox: HTMLElement = fixture.nativeElement.querySelector('sympl-check-box');
        checkBox.dispatchEvent(new CustomEvent<boolean>('symplvalue', { detail: !checked }));
        checkBox.dispatchEvent(new CustomEvent<boolean>('symplvalue', { detail: checked }));
        validCode();
        component.submitCode();
        expect(mockAuthService.completeMfaLogin).toHaveBeenCalledWith({ ChallengeToken: 'challenge', MfaRequestId: 'req-1', RememberDevice: checked });
        discardPeriodicTasks();
      }));
    });

    it('should normalise any non-boolean rememberDevice value to false in the submission', () => {
      component.codeForm.patchValue({ code: '123456', rememberDevice: 'on' });
      expect(component.submission).toEqual({ code: '123456', rememberDevice: false });
    });

    it('should close and emit null for any other login status', () => {
      mockElaService.validateOtp.and.returnValue(of({}));
      mockAuthService.completeMfaLogin.and.returnValue(of(null));
      spyOn(component.loginComplete, 'emit');
      validCode();
      component.submitCode();
      expect(component.formSaved).toBeNull();
      expect(component.formClosed).toBeTrue();
      expect(mockModalRef.hide).toHaveBeenCalled();
      expect(component.loginComplete.emit).toHaveBeenCalledWith(null);
    });

    it('should close and emit null when completeMfaLogin errors', () => {
      mockElaService.validateOtp.and.returnValue(of({}));
      mockAuthService.completeMfaLogin.and.returnValue(throwError(() => new Error('fail')));
      resendTracking.increment();
      spyOn(component.loginComplete, 'emit');
      validCode();
      component.submitCode();
      expect(component.formClosed).toBeTrue();
      expect(mockModalRef.hide).toHaveBeenCalled();
      expect(component.loginComplete.emit).toHaveBeenCalledWith(null);
      expect(resendTracking.resendCount()).toBe(0);
    });
  });

  describe('cancel dialog', () => {
    const dialog = { open: jasmine.createSpy('open') };

    beforeEach(() => {
      dialog.open.calls.reset();
      component.cancelDialog = dialog as any;
    });

    it('should open the cancel confirmation dialog on close()', () => {
      component.close();
      expect(dialog.open).toHaveBeenCalled();
      expect(mockModalRef.hide).not.toHaveBeenCalled();
    });

    it('should reset resend tracking and emit cancelRequested when the cancel is confirmed', () => {
      resendTracking.increment();
      spyOn(component.cancelRequested, 'emit');
      component.onCancelConfirmed();
      expect(resendTracking.resendCount()).toBe(0);
      expect(component.cancelRequested.emit).toHaveBeenCalled();
    });
  });
});
