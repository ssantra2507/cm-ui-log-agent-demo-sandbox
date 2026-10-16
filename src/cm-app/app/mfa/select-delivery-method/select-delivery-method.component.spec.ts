import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import { of, throwError } from 'rxjs';
import { ELAService } from 'projects/cm-midas-api';

import { SelectDeliveryMethodComponent } from './select-delivery-method.component';

describe('SelectDeliveryMethodComponent', () => {
  let component: SelectDeliveryMethodComponent;
  let fixture: ComponentFixture<SelectDeliveryMethodComponent>;

  const mockModalRef = {
    hide: jasmine.createSpy('hide'),
  };
  const mockElaService = {
    apiELAGenerateOtpPost: jasmine.createSpy('apiELAGenerateOtpPost'),
  };
  const mockToastr = {
    error: jasmine.createSpy('error'),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SelectDeliveryMethodComponent],
      providers: [
        { provide: BsModalRef, useValue: mockModalRef },
        { provide: ELAService, useValue: mockElaService },
        { provide: ToastrService, useValue: mockToastr },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(SelectDeliveryMethodComponent);
    component = fixture.componentInstance;

    mockModalRef.hide.calls.reset();
    mockElaService.apiELAGenerateOtpPost.calls.reset();
    mockToastr.error.calls.reset();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have no delivery method selected', () => {
      expect(component.selectedMethod).toBeNull();
    });

    it('should default codeValidityMinutes to 3', () => {
      expect(component.codeValidityMinutes).toBe(3);
    });
  });

  describe('ngOnInit', () => {
    it('should preselect the only delivery option', () => {
      component.deliveryOptions = [{ key: 'email', text: 'Email me' }];
      component.ngOnInit();
      expect(component.selectedMethod).toBe('email');
    });

    it('should not preselect when there are several delivery options', () => {
      component.deliveryOptions = [
        { key: 'email', text: 'Email me' },
        { key: 'sms', text: 'Text me' },
      ];
      component.ngOnInit();
      expect(component.selectedMethod).toBeNull();
    });

    it('should not throw in ngAfterViewInit', () => {
      expect(() => component.ngAfterViewInit()).not.toThrow();
    });
  });

  describe('onDeliveryMethodChange', () => {
    it('should set selectedMethod from a string value', () => {
      component.onDeliveryMethodChange('email');
      expect(component.selectedMethod).toBe('email');
    });

    it('should read the key from a CustomEvent detail', () => {
      component.onDeliveryMethodChange(new CustomEvent('change', { detail: 'sms' }));
      expect(component.selectedMethod).toBe('sms');
    });

    it('should fall back to null when a CustomEvent has no detail', () => {
      component.onDeliveryMethodChange(new CustomEvent('change'));
      expect(component.selectedMethod).toBeNull();
    });

    it('should read the value from a native radio change event', () => {
      const input = document.createElement('input');
      input.value = 'email';
      const event = new Event('change');
      Object.defineProperty(event, 'target', { value: input });
      component.onDeliveryMethodChange(event);
      expect(component.selectedMethod).toBe('email');
    });

    it('should fall back to null when a native event has no target', () => {
      component.onDeliveryMethodChange(new Event('change'));
      expect(component.selectedMethod).toBeNull();
    });
  });

  describe('onEditMfaMethods', () => {
    it('should emit editMfaMethods', () => {
      spyOn(component.editMfaMethods, 'emit');
      component.onEditMfaMethods();
      expect(component.editMfaMethods.emit).toHaveBeenCalled();
    });
  });

  describe('sendCode', () => {
    it('should not call GenerateOtp when no method is selected', () => {
      component.sendCode();
      expect(mockElaService.apiELAGenerateOtpPost).not.toHaveBeenCalled();
    });

    it('should set formSaved, formClosed, and hide the modal on success', () => {
      mockElaService.apiELAGenerateOtpPost.and.returnValue(of({ mfaRequestId: 'req-1' }));
      component.selectedMethod = 'email';
      component.sendCode();
      expect(component.mfaRequestId).toBe('req-1');
      expect(component.formSaved).toBeTrue();
      expect(component.formClosed).toBeTrue();
      expect(mockModalRef.hide).toHaveBeenCalled();
    });

    it('should ignore a second click while a request is in flight', () => {
      mockElaService.apiELAGenerateOtpPost.and.returnValue(of({ mfaRequestId: 'req-1' }));
      component.selectedMethod = 'email';
      component.isSending = true;
      component.sendCode();
      expect(mockElaService.apiELAGenerateOtpPost).not.toHaveBeenCalled();
    });

    it('should send the contact value for the selected method', () => {
      mockElaService.apiELAGenerateOtpPost.and.returnValue(of({ mfaRequestId: 'req-1' }));
      component.userKey = 'a@b.com';
      component.contactValues = { email: 'a@b.com' };
      component.selectedMethod = 'email';
      component.sendCode();
      expect(mockElaService.apiELAGenerateOtpPost).toHaveBeenCalledWith({
        UserKey: 'a@b.com',
        MfaMethod: 'email',
        ContactValue: 'a@b.com',
      });
    });

    it('should send an empty contact value when none is configured for the method', () => {
      mockElaService.apiELAGenerateOtpPost.and.returnValue(of({ mfaRequestId: 'req-1' }));
      component.contactValues = {};
      component.selectedMethod = 'email';
      component.sendCode();
      expect(mockElaService.apiELAGenerateOtpPost.calls.mostRecent().args[0].ContactValue).toBe('');
    });

    it('should show an error and allow retry when GenerateOtp fails', () => {
      mockElaService.apiELAGenerateOtpPost.and.returnValue(throwError(() => new Error('fail')));
      component.selectedMethod = 'email';
      component.sendCode();
      expect(mockToastr.error).toHaveBeenCalled();
      expect(component.isSending).toBeFalse();
      expect(mockModalRef.hide).not.toHaveBeenCalled();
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

    it('should emit cancelRequested when the cancel is confirmed', () => {
      spyOn(component.cancelRequested, 'emit');
      component.onCancelConfirmed();
      expect(component.cancelRequested.emit).toHaveBeenCalled();
    });
  });
});
