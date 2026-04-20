import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule, UntypedFormBuilder } from '@angular/forms';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { of } from 'rxjs';
import { LinkMidasToADComponent } from './link-midas-to-ad.component';
import { AuthenticationService } from 'src/cm-services/public-api';

describe('LinkMidasToADComponent', () => {
  let component: LinkMidasToADComponent;
  let fixture: ComponentFixture<LinkMidasToADComponent>;

  const mockModalRef = {
    hide: jasmine.createSpy('hide'),
  };

  const mockAuthService = {
    actDirUsernameVerify: jasmine.createSpy('actDirUsernameVerify').and.returnValue(of(0)),
  };

  beforeEach(async () => {
    mockModalRef.hide.calls.reset();
    mockAuthService.actDirUsernameVerify.calls.reset();
    mockAuthService.actDirUsernameVerify.and.returnValue(of(0));

    await TestBed.configureTestingModule({
      declarations: [LinkMidasToADComponent],
      imports: [ReactiveFormsModule],
      providers: [
        UntypedFormBuilder,
        { provide: BsModalRef, useValue: mockModalRef },
        { provide: AuthenticationService, useValue: mockAuthService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(LinkMidasToADComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have loginError set to false', () => {
      expect(component.loginError).toBeFalse();
    });

    it('should have formSaved set to null', () => {
      expect(component.formSaved).toBeNull();
    });

    it('should have formClosed set to null', () => {
      expect(component.formClosed).toBeNull();
    });

    it('should have loginForm with username and password controls', () => {
      expect(component.loginForm.contains('username')).toBeTrue();
      expect(component.loginForm.contains('password')).toBeTrue();
    });

    it('should have loginForm invalid when empty', () => {
      expect(component.loginForm.invalid).toBeTrue();
    });

    it('should have loginForm valid when username and password are provided', () => {
      component.loginForm.patchValue({ username: 'user1', password: 'pass1' });
      expect(component.loginForm.valid).toBeTrue();
    });
  });

  describe('ngOnInit', () => {
    it('should exist and be callable', () => {
      expect(() => component.ngOnInit()).not.toThrow();
    });
  });

  describe('ngOnDestroy', () => {
    it('should call messageRef.hide when messageRef is truthy', () => {
      const mockMessageRef = { hide: jasmine.createSpy('hide') };
      component.messageRef = mockMessageRef;
      component.ngOnDestroy();
      expect(mockMessageRef.hide).toHaveBeenCalled();
    });

    it('should not throw when messageRef is falsy', () => {
      component.messageRef = null;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });

    it('should not throw when messageRef is undefined', () => {
      component.messageRef = undefined;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });

  describe('hideError', () => {
    it('should set loginError to false', () => {
      component.loginError = true;
      component.hideError();
      expect(component.loginError).toBeFalse();
    });
  });

  describe('close', () => {
    it('should set formClosed to true', () => {
      component.close();
      expect(component.formClosed).toBeTrue();
    });

    it('should call linkmidasRef.hide', () => {
      component.close();
      expect(mockModalRef.hide).toHaveBeenCalled();
    });
  });

  describe('login', () => {
    it('should set username and password from loginForm values', () => {
      component.loginForm.patchValue({ username: 'testUser', password: 'testPass' });
      component.login();
      expect(component.username).toBe('testUser');
      expect(component.password).toBe('testPass');
    });

    it('should trim the password before calling validateUserPass', () => {
      component.loginForm.patchValue({ username: 'testUser', password: '  testPass  ' });
      component.login();
      expect(mockAuthService.actDirUsernameVerify).toHaveBeenCalledWith('testUser', 'testPass');
    });

    it('should call authenticationService.actDirUsernameVerify', () => {
      component.loginForm.patchValue({ username: 'user1', password: 'pass1' });
      component.login();
      expect(mockAuthService.actDirUsernameVerify).toHaveBeenCalledWith('user1', 'pass1');
    });
  });

  describe('validateUserPass (via login)', () => {
    beforeEach(() => {
      component.loginForm.patchValue({ username: 'user1', password: 'pass1' });
    });

    it('should set status to Success and close on response 0', () => {
      mockAuthService.actDirUsernameVerify.and.returnValue(of(0));
      const closeSpy = spyOn(component, 'close');
      component.login();
      expect(component.loginStatus).toBe('Success');
      expect(component.loginError).toBeFalse();
      expect(closeSpy).toHaveBeenCalled();
    });

    it('should set status to invalid message and loginError to true on response 1', () => {
      mockAuthService.actDirUsernameVerify.and.returnValue(of(1));
      component.login();
      expect(component.loginStatus).toBe('Invalid username and/or password');
      expect(component.loginError).toBeTrue();
    });

    it('should set status to account locked message and loginError to true on response 2', () => {
      mockAuthService.actDirUsernameVerify.and.returnValue(of(2));
      component.login();
      expect(component.loginStatus).toBe('Your account is locked.<br/>Contact your System Manager for Assistance.');
      expect(component.loginError).toBeTrue();
    });

    it('should set status to unknown message and loginError to true on unexpected response', () => {
      mockAuthService.actDirUsernameVerify.and.returnValue(of(99));
      component.login();
      expect(component.loginStatus).toBe('Unknown login status: 99. Contact your System Manager for Assistance');
      expect(component.loginError).toBeTrue();
    });
  });

  describe('setStatus (via login)', () => {
    beforeEach(() => {
      component.loginForm.patchValue({ username: 'user1', password: 'pass1' });
    });

    it('should set loginError to false when status is Success', () => {
      mockAuthService.actDirUsernameVerify.and.returnValue(of(0));
      spyOn(component, 'close');
      component.login();
      expect(component.loginError).toBeFalse();
    });

    it('should set loginError to true when status is not Success', () => {
      mockAuthService.actDirUsernameVerify.and.returnValue(of(1));
      component.login();
      expect(component.loginError).toBeTrue();
    });
  });
});
