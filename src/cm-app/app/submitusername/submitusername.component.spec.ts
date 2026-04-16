import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { of } from 'rxjs';

import { SubmitusernameComponent } from './submitusername.component';
import { AuthenticationService } from 'src/cm-services/public-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { BsModalRef } from 'ngx-bootstrap/modal';

describe('SubmitusernameComponent', () => {
  let component: SubmitusernameComponent;
  let fixture: ComponentFixture<SubmitusernameComponent>;

  const mockModalRef = {
    hide: jasmine.createSpy('hide'),
  };

  const mockAuthService = {
    sendForgetPasswordMail: jasmine.createSpy('sendForgetPasswordMail').and.returnValue(of(1)),
    isAppModeCM: jasmine.createSpy('isAppModeCM').and.returnValue(true),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SubmitusernameComponent, ReactiveFormsModule],
      providers: [
        { provide: BsModalRef, useValue: mockModalRef },
        { provide: AuthenticationService, useValue: mockAuthService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(SubmitusernameComponent);
    component = fixture.componentInstance;

    // Reset spies before each test
    mockModalRef.hide.calls.reset();
    mockAuthService.sendForgetPasswordMail.calls.reset();
    mockAuthService.isAppModeCM.calls.reset();
  });

  describe('INITIAL STATE', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should have validUsername set to false', () => {
      expect(component.validUsername).toBeFalse();
    });

    it('should have selectInvalidField set to false', () => {
      expect(component.selectInvalidField).toBeFalse();
    });

    it('should have invalidUsername set to false', () => {
      expect(component.invalidUsername).toBeFalse();
    });

    it('should initialize userNameForm with empty userName', () => {
      expect(component.userNameForm).toBeDefined();
      expect(component.userNameForm.get('userName').value).toBe('');
    });
  });

  describe('validationError', () => {
    it('should delegate to Utilities.validationError and return its result', () => {
      spyOn(Utilities, 'validationError').and.returnValue('Username is required');
      const control = component.userNameForm.get('userName');
      const result = component.validationError(control);
      expect(Utilities.validationError).toHaveBeenCalledWith(control);
      expect(result).toBe('Username is required');
    });

    it('should return false when Utilities.validationError returns false', () => {
      spyOn(Utilities, 'validationError').and.returnValue(false);
      const control = component.userNameForm.get('userName');
      const result = component.validationError(control);
      expect(result).toBeFalse();
    });
  });

  describe('editUsername', () => {
    it('should set validUsername and invalidUsername to false', () => {
      component.validUsername = true;
      component.invalidUsername = true;

      component.editUsername();

      expect(component.validUsername).toBeFalse();
      expect(component.invalidUsername).toBeFalse();
    });
  });

  describe('loadHelpDocument', () => {
    it('should be defined and callable', () => {
      expect(() => component.loadHelpDocument()).not.toThrow();
    });
  });

  describe('close', () => {
    it('should call submitUsernameRef.hide()', () => {
      component.close();
      expect(mockModalRef.hide).toHaveBeenCalled();
    });
  });

  describe('triggerResetPasswordMail', () => {
    describe('when userName has a value', () => {
      beforeEach(() => {
        component.userNameForm.get('userName').setValue('testuser');
      });

      it('should call sendForgetPasswordMail with correct params when response is 1 (valid)', () => {
        mockAuthService.sendForgetPasswordMail.and.returnValue(of(1));

        component.triggerResetPasswordMail();

        expect(mockAuthService.sendForgetPasswordMail).toHaveBeenCalledWith('testuser', 1);
        expect(component.validUsername).toBeTrue();
        expect(component.invalidUsername).toBeFalse();
        expect(component.userNameForm.get('userName').disabled).toBeTrue();
      });

      it('should set invalidUsername to true when response is not 1 (invalid)', () => {
        mockAuthService.sendForgetPasswordMail.and.returnValue(of(0));

        component.triggerResetPasswordMail();

        expect(mockAuthService.sendForgetPasswordMail).toHaveBeenCalledWith('testuser', 1);
        expect(component.invalidUsername).toBeTrue();
        expect(component.validUsername).toBeFalse();
      });

      it('should set invalidUsername to true when response is any non-1 value', () => {
        mockAuthService.sendForgetPasswordMail.and.returnValue(of(2));

        component.triggerResetPasswordMail();

        expect(component.invalidUsername).toBeTrue();
        expect(component.validUsername).toBeFalse();
      });
    });

    describe('when userName is empty', () => {
      it('should set required error on userName control and set selectInvalidField to true', () => {
        component.userNameForm.get('userName').setValue('');

        component.triggerResetPasswordMail();

        expect(mockAuthService.sendForgetPasswordMail).not.toHaveBeenCalled();
        expect(component.userNameForm.get('userName').errors).toEqual({ required: true });
        expect(component.selectInvalidField).toBeTrue();
      });

      it('should set required error when userName is null', () => {
        component.userNameForm.get('userName').setValue(null);

        component.triggerResetPasswordMail();

        expect(mockAuthService.sendForgetPasswordMail).not.toHaveBeenCalled();
        expect(component.userNameForm.get('userName').errors).toEqual({ required: true });
        expect(component.selectInvalidField).toBeTrue();
      });
    });
  });
});
