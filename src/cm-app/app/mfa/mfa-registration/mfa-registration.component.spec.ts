import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { of, throwError } from 'rxjs';
import { ELAService } from 'projects/cm-midas-api';

import { MfaRegistrationComponent } from './mfa-registration.component';

describe('MfaRegistrationComponent', () => {
  let component: MfaRegistrationComponent;
  let fixture: ComponentFixture<MfaRegistrationComponent>;

  const mockModalRef = {
    hide: jasmine.createSpy('hide'),
  };
  const mockElaService = {
    setMFARegistrationStatus: jasmine.createSpy('setMFARegistrationStatus'),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MfaRegistrationComponent],
      providers: [
        { provide: BsModalRef, useValue: mockModalRef },
        { provide: ELAService, useValue: mockElaService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(MfaRegistrationComponent);
    component = fixture.componentInstance;

    mockElaService.setMFARegistrationStatus.calls.reset();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should prefill the email control when an email is provided', () => {
      component.email = 'a@b.com';
      component.ngOnInit();
      expect(component.emailForm.value.email).toBe('a@b.com');
    });

    it('should leave the email control empty when no email is provided', () => {
      component.ngOnInit();
      expect(component.emailForm.value.email).toBe('');
    });

    it('should disable the email control when the email is locked', () => {
      component.email = 'a@b.com';
      component.emailLocked = true;
      component.ngOnInit();
      expect(component.emailForm.get('email').disabled).toBeTrue();
      expect(component.emailForm.getRawValue().email).toBe('a@b.com');
    });

    it('should keep the email control editable when the email is not locked', () => {
      component.email = 'a@b.com';
      component.emailLocked = false;
      component.ngOnInit();
      expect(component.emailForm.get('email').enabled).toBeTrue();
    });

    it('should keep the email control editable when locked but no email is provided', () => {
      component.emailLocked = true;
      component.ngOnInit();
      expect(component.emailForm.get('email').enabled).toBeTrue();
    });
  });

  describe('emailError', () => {
    it('should be empty while the control is valid', () => {
      component.emailForm.patchValue({ email: 'a@b.com' });
      expect(component.emailError).toBe('');
    });

    it('should report a required error for an empty email', () => {
      expect(component.emailError).toBe('Email is required.');
    });

    it('should report an invalid format error', () => {
      component.emailForm.patchValue({ email: 'not-an-email' });
      expect(component.emailError).toBe('Please enter a valid email address.');
    });

    it('should treat a null value as invalid', () => {
      component.emailForm.get('email').setValue(null);
      expect(component.emailError).toBe('Email is required.');
    });
  });

  describe('onEmailBlur', () => {
    it('should mark the email control as touched', () => {
      component.onEmailBlur();
      expect(component.emailForm.get('email').touched).toBeTrue();
    });
  });

  describe('onSave', () => {
    it('should not call the API when the form is invalid', () => {
      component.onSave();
      expect(mockElaService.setMFARegistrationStatus).not.toHaveBeenCalled();
      expect(component.emailForm.get('email').touched).toBeTrue();
    });

    it('should not call the API while a save is already in progress', () => {
      component.emailForm.patchValue({ email: 'a@b.com' });
      component.isSaving.set(true);
      component.onSave();
      expect(mockElaService.setMFARegistrationStatus).not.toHaveBeenCalled();
    });

    it('should save the registration status and emit the email on success', () => {
      mockElaService.setMFARegistrationStatus.and.returnValue(of({}));
      spyOn(component.saved, 'emit');
      component.userID = 'user1';
      component.emailForm.patchValue({ email: 'a@b.com' });
      component.onSave();
      expect(mockElaService.setMFARegistrationStatus).toHaveBeenCalledWith({ UserID: 'user1', Email: 'a@b.com' });
      expect(component.isSaving()).toBeFalse();
      expect(component.saved.emit).toHaveBeenCalledWith('a@b.com');
    });

    it('should still save the locked email even though the control is disabled', () => {
      mockElaService.setMFARegistrationStatus.and.returnValue(of({}));
      spyOn(component.saved, 'emit');
      component.userID = 'user1';
      component.email = 'a@b.com';
      component.emailLocked = true;
      component.ngOnInit();
      component.onSave();
      expect(mockElaService.setMFARegistrationStatus).toHaveBeenCalledWith({ UserID: 'user1', Email: 'a@b.com' });
      expect(component.saved.emit).toHaveBeenCalledWith('a@b.com');
    });

    it('should still emit the email when the API call fails', () => {
      mockElaService.setMFARegistrationStatus.and.returnValue(throwError(() => new Error('fail')));
      spyOn(component.saved, 'emit');
      component.emailForm.patchValue({ email: 'a@b.com' });
      component.onSave();
      expect(component.isSaving()).toBeFalse();
      expect(component.saved.emit).toHaveBeenCalledWith('a@b.com');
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

    it('should emit cancelRequested when the cancel is confirmed', () => {
      spyOn(component.cancelRequested, 'emit');
      component.onCancelConfirmed();
      expect(component.cancelRequested.emit).toHaveBeenCalled();
    });
  });
});
