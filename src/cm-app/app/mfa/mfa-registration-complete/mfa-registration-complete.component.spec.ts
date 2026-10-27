import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ToastrService } from 'ngx-toastr';
import { of, throwError } from 'rxjs';
import { ELAService } from 'projects/cm-midas-api';

import { MfaRegistrationCompleteComponent } from './mfa-registration-complete.component';

describe('MfaRegistrationCompleteComponent', () => {
  let component: MfaRegistrationCompleteComponent;
  let fixture: ComponentFixture<MfaRegistrationCompleteComponent>;

  const mockElaService = {
    generateOtp: jasmine.createSpy('generateOtp'),
  };
  const mockToastr = {
    error: jasmine.createSpy('error'),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MfaRegistrationCompleteComponent],
      providers: [
        { provide: ELAService, useValue: mockElaService },
        { provide: ToastrService, useValue: mockToastr },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(MfaRegistrationCompleteComponent);
    component = fixture.componentInstance;

    mockElaService.generateOtp.calls.reset();
    mockToastr.error.calls.reset();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('editDisabled', () => {
    it('should default to false so Edit is clickable', () => {
      expect(component.editDisabled).toBeFalse();
    });

    const editButton = (): HTMLElement & { disabled?: boolean } => fixture.nativeElement.querySelector('sympl-secondary-button[text="Edit"]');

    it('should leave the Edit button enabled when editDisabled is false', () => {
      fixture.detectChanges();
      expect(editButton().disabled).toBeFalsy();
    });

    it('should disable the Edit button when editDisabled is true', () => {
      component.editDisabled = true;
      fixture.detectChanges();
      expect(editButton().disabled).toBeTrue();
    });
  });

  describe('onEdit', () => {
    it('should emit editRequested', () => {
      spyOn(component.editRequested, 'emit');
      component.onEdit();
      expect(component.editRequested.emit).toHaveBeenCalled();
    });
  });

  describe('onSendCode', () => {
    it('should ignore the click while a request is in flight', () => {
      component.isSending.set(true);
      component.onSendCode();
      expect(mockElaService.generateOtp).not.toHaveBeenCalled();
    });

    it('should generate an OTP and emit the request id', () => {
      mockElaService.generateOtp.and.returnValue(of({ mfaRequestId: 'req-1' }));
      spyOn(component.sendCodeRequested, 'emit');
      component.userKey = 'user1';
      component.contactValue = 'a@b.com';
      component.onSendCode();
      expect(mockElaService.generateOtp).toHaveBeenCalledWith({
        UserKey: 'user1',
        MfaMethod: 'email',
        ContactValue: 'a@b.com',
      });
      expect(component.sendCodeRequested.emit).toHaveBeenCalledWith('req-1');
    });

    it('should emit undefined when the response has no body', () => {
      mockElaService.generateOtp.and.returnValue(of(null));
      spyOn(component.sendCodeRequested, 'emit');
      component.onSendCode();
      expect(component.sendCodeRequested.emit).toHaveBeenCalledWith(undefined);
    });

    it('should show an error and allow retry when the API call fails', () => {
      mockElaService.generateOtp.and.returnValue(throwError(() => new Error('fail')));
      spyOn(component.sendCodeRequested, 'emit');
      component.onSendCode();
      expect(component.isSending()).toBeFalse();
      expect(mockToastr.error).toHaveBeenCalled();
      expect(component.sendCodeRequested.emit).not.toHaveBeenCalled();
    });
  });

  describe('cancel dialog', () => {
    const dialog = { open: jasmine.createSpy('open'), close: jasmine.createSpy('close') };

    beforeEach(() => {
      dialog.open.calls.reset();
      dialog.close.calls.reset();
      component.cancelDialog = { nativeElement: dialog } as any;
    });

    it('should open the cancel confirmation dialog on onCancel()', () => {
      component.onCancel();
      expect(dialog.open).toHaveBeenCalled();
    });

    it('should dismiss the dialog when the cancel is declined', () => {
      component.onCancelDeclined();
      expect(dialog.close).toHaveBeenCalled();
    });

    it('should emit cancelled when the cancel is confirmed', () => {
      spyOn(component.cancelled, 'emit');
      component.onCancelConfirmed();
      expect(component.cancelled.emit).toHaveBeenCalled();
    });
  });
});
