import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';

import { CodeExpiredComponent } from './code-expired.component';
import { MfaResendTrackingService } from '../mfa-resend-tracking.service';

describe('CodeExpiredComponent', () => {
  let component: CodeExpiredComponent;
  let fixture: ComponentFixture<CodeExpiredComponent>;
  let resendTracking: MfaResendTrackingService;

  const mockModalRef = {
    hide: jasmine.createSpy('hide'),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CodeExpiredComponent],
      providers: [{ provide: BsModalRef, useValue: mockModalRef }],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(CodeExpiredComponent);
    component = fixture.componentInstance;
    resendTracking = TestBed.inject(MfaResendTrackingService);
    resendTracking.reset();

    mockModalRef.hide.calls.reset();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should not be saved or closed', () => {
      expect(component.formSaved).toBeNull();
      expect(component.formClosed).toBeNull();
    });

    it('should expose the resend tracking canResend signal', () => {
      expect(component.canResend()).toBeTrue();
      for (let i = 0; i < MfaResendTrackingService.MAX_RESEND_ATTEMPTS; i++) {
        resendTracking.increment();
      }
      expect(component.canResend()).toBeFalse();
    });
  });

  describe('onResendCode', () => {
    it('should count the attempt, emit resendCode and hide the modal', () => {
      spyOn(component.resendCode, 'emit');
      component.onResendCode();
      expect(resendTracking.resendCount()).toBe(1);
      expect(component.formSaved).toBeTrue();
      expect(component.formClosed).toBeTrue();
      expect(component.resendCode.emit).toHaveBeenCalled();
      expect(mockModalRef.hide).toHaveBeenCalled();
    });

    it('should do nothing once the resend limit is reached', () => {
      for (let i = 0; i < MfaResendTrackingService.MAX_RESEND_ATTEMPTS; i++) {
        resendTracking.increment();
      }
      spyOn(component.resendCode, 'emit');
      component.onResendCode();
      expect(component.resendCode.emit).not.toHaveBeenCalled();
      expect(component.formSaved).toBeNull();
      expect(mockModalRef.hide).not.toHaveBeenCalled();
    });
  });

  describe('onChangeDeliveryMethod', () => {
    it('should emit changeDeliveryMethod', () => {
      spyOn(component.changeDeliveryMethod, 'emit');
      component.onChangeDeliveryMethod();
      expect(component.changeDeliveryMethod.emit).toHaveBeenCalled();
    });
  });

  describe('cancel dialog', () => {
    const dialog = { open: jasmine.createSpy('open'), close: jasmine.createSpy('close') };

    beforeEach(() => {
      dialog.open.calls.reset();
      dialog.close.calls.reset();
      component.cancelDialog = { nativeElement: dialog } as any;
    });

    it('should open the cancel confirmation dialog on close()', () => {
      component.close();
      expect(dialog.open).toHaveBeenCalled();
    });

    it('should dismiss the dialog when the cancel is declined', () => {
      component.onCancelDeclined();
      expect(dialog.close).toHaveBeenCalled();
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
