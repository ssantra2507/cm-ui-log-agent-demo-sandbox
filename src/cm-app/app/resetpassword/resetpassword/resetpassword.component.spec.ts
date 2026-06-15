import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, Pipe, PipeTransform, SecurityContext } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, UntypedFormBuilder } from '@angular/forms';
import { DomSanitizer } from '@angular/platform-browser';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Subject, of, throwError } from 'rxjs';
import { ResetpasswordComponent } from './resetpassword.component';
import { AuthenticationService } from 'src/cm-services/public-api';
import { AuthService } from 'projects/cm-midas-api';
import { HelpService } from 'src/cm-help/service/help.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { MessageIcon } from 'src/cm-core/modal/message/message.component';

@Pipe({ standalone: true, name: 'sanitizeHtml' })
class MockSanitizeHtmlPipe implements PipeTransform {
  transform(value: string) { return value; }
}

describe('ResetpasswordComponent', () => {
  let component: ResetpasswordComponent;
  let fixture: ComponentFixture<ResetpasswordComponent>;

  const mockAuthenticationService = {
    Config: { DBServerName: 'TestServer', DBServerNameSpace: 'TestNS', AppVersion: '11.3.0' },
    resetPasswordToken: 'valid-token',
    getPasswordInfo: jasmine.createSpy('getPasswordInfo').and.returnValue(of({ MinNumberChars: 6, MaxNumberChars: 20, RequireComplexPasswords: true })),
    userLogin: jasmine.createSpy('userLogin').and.returnValue(Promise.resolve({ LoginStatus: 'OK' })),
    encryptString: jasmine.createSpy('encryptString').and.returnValue(of('encryptedPwd')),
    logout: jasmine.createSpy('logout'),
    isAppModeCM: jasmine.createSpy('isAppModeCM').and.returnValue(true),
  };

  const mockAuthService = {
    validateForgetPasswordToken: jasmine.createSpy('validateForgetPasswordToken').and.returnValue(of({ Status: 1, Message: 'TestUser' })),
    userPasswordChange: jasmine.createSpy('userPasswordChange').and.returnValue(of('OK')),
  };

  const mockModalService = {
    show: jasmine.createSpy('show').and.returnValue({ content: { formclosed: true } }),
    onHidden: new Subject(),
  };

  const mockHelpService = {};

  const mockSanitizer = {
    sanitize: jasmine.createSpy('sanitize').and.callFake((_ctx: SecurityContext, val: string) => val),
  };

  const mockCommonPropertiesService = {
    getLoginCPTCopyrightNotice: jasmine.createSpy('getLoginCPTCopyrightNotice').and.returnValue(of('CPT Notice')),
  };

  beforeEach(async () => {
    // Reset spies
    mockAuthenticationService.resetPasswordToken = 'valid-token';
    mockAuthenticationService.getPasswordInfo.calls.reset();
    mockAuthenticationService.getPasswordInfo.and.returnValue(of({ MinNumberChars: 6, MaxNumberChars: 20, RequireComplexPasswords: true }));
    mockAuthenticationService.userLogin.calls.reset();
    mockAuthenticationService.userLogin.and.returnValue(Promise.resolve({ LoginStatus: 'OK' }));
    mockAuthenticationService.encryptString.calls.reset();
    mockAuthenticationService.encryptString.and.returnValue(of('encryptedPwd'));
    mockAuthenticationService.logout.calls.reset();
    mockAuthService.validateForgetPasswordToken.calls.reset();
    mockAuthService.validateForgetPasswordToken.and.returnValue(of({ Status: 1, Message: 'TestUser' }));
    mockAuthService.userPasswordChange.calls.reset();
    mockAuthService.userPasswordChange.and.returnValue(of('OK'));
    mockModalService.show.calls.reset();
    mockModalService.show.and.returnValue({ content: { formclosed: true } });
    mockSanitizer.sanitize.calls.reset();
    mockSanitizer.sanitize.and.callFake((_ctx: SecurityContext, val: string) => val);

    await TestBed.configureTestingModule({
      imports: [ResetpasswordComponent, ReactiveFormsModule],
      providers: [
        UntypedFormBuilder,
        { provide: AuthenticationService, useValue: mockAuthenticationService },
        { provide: AuthService, useValue: mockAuthService },
        { provide: BsModalService, useValue: mockModalService },
        { provide: HelpService, useValue: mockHelpService },
        { provide: DomSanitizer, useValue: mockSanitizer },
        { provide: CommonPropertiesService, useValue: mockCommonPropertiesService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(ResetpasswordComponent, {
        set: { imports: [CommonModule, ReactiveFormsModule, MockSanitizeHtmlPipe], schemas: [NO_ERRORS_SCHEMA] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(ResetpasswordComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have passwordError set to false', () => {
      expect(component.passwordError).toBeFalse();
    });

    it('should have loginError set to false', () => {
      expect(component.loginError).toBeFalse();
    });

    it('should have passwordMessage as empty string', () => {
      expect(component.passwordMessage).toBe('');
    });

    it('should have passwordSaveMessage as empty string', () => {
      expect(component.passwordSaveMessage).toBe('');
    });

    it('should have newPasswordDisable set to false', () => {
      expect(component.newPasswordDisable).toBeFalse();
    });

    it('should have cpPasswordForm with newPassword and reEnterNewpassword controls', () => {
      expect(component.cpPasswordForm.contains('newPassword')).toBeTrue();
      expect(component.cpPasswordForm.contains('reEnterNewpassword')).toBeTrue();
    });

    it('should have symplFooterlinks with contact key', () => {
      expect(component.symplFooterlinks.length).toBe(1);
      expect(component.symplFooterlinks[0].key).toBe('contact');
    });
  });

  describe('ngOnInit', () => {
    it('should call getPasswordInfo', () => {
      component.ngOnInit();
      expect(mockAuthenticationService.getPasswordInfo).toHaveBeenCalled();
    });

    it('should set userName from token validation when token is valid and response Status is 1', () => {
      component.ngOnInit();
      expect(mockAuthService.validateForgetPasswordToken).toHaveBeenCalledWith('valid-token');
      expect(component.userName).toBe('TestUser');
    });

    it('should set passwordMessage and disable form when resetPasswordToken is null', () => {
      mockAuthenticationService.resetPasswordToken = null;
      component.ngOnInit();
      expect(component.passwordMessage).toContain('This password reset link is no longer valid');
      expect(component.newPasswordDisable).toBeTrue();
    });

    it('should set passwordMessage and passwordError when token validation response Status is not 1', () => {
      mockAuthService.validateForgetPasswordToken.and.returnValue(of({ Status: 0, Message: '' }));
      component.ngOnInit();
      expect(component.passwordMessage).toContain('This password reset link is no longer valid');
      expect(component.passwordError).toBeTrue();
      expect(component.newPasswordDisable).toBeTrue();
    });

    it('should call loginUserWithPassword with empty credentials and FOCUSRDE when token is not null', () => {
      component.ngOnInit();
      expect(mockAuthenticationService.userLogin).toHaveBeenCalledWith('', '', 'FOCUSRDE', false);
    });
  });

  describe('loginUserWithPassword', () => {
    it('should call userLogin and processLogin', async () => {
      mockAuthenticationService.userLogin.and.returnValue(Promise.resolve({ LoginStatus: 'OK' }));
      await component['loginUserWithPassword']('user', 'pass', 'FOCUSRDE');
      expect(mockAuthenticationService.userLogin).toHaveBeenCalledWith('user', 'pass', 'FOCUSRDE', false);
      expect(component.loginError).toBeFalse();
    });
  });

  describe('processLogin (via loginUserWithPassword)', () => {
    it('should set loginError to false when LoginStatus is OK', () => {
      component['processLogin']({ LoginStatus: 'OK' } as any);
      expect(component.loginError).toBeFalse();
    });

    it('should set loginStatus to Failed and loginError to true when LoginStatus is Failed', () => {
      component['processLogin']({ LoginStatus: 'Failed' } as any);
      expect(component.loginStatus).toBe('Failed');
      expect(component.loginError).toBeTrue();
    });

    it('should set loginStatus to Other and loginError to true for unknown LoginStatus', () => {
      component['processLogin']({ LoginStatus: 'LockedOut' } as any);
      expect(component.loginStatus).toBe('Other');
      expect(component.loginError).toBeTrue();
    });
  });

  describe('ngOnDestroy', () => {
    it('should not throw', () => {
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });

  describe('passwordsNotEqual', () => {
    it('should return true when passwords differ', () => {
      component.cpPasswordForm.patchValue({ newPassword: 'abc', reEnterNewpassword: 'xyz' });
      expect(component.passwordsNotEqual()).toBeTrue();
    });

    it('should return false when passwords match', () => {
      component.cpPasswordForm.patchValue({ newPassword: 'abc', reEnterNewpassword: 'abc' });
      expect(component.passwordsNotEqual()).toBeFalse();
    });
  });

  describe('hideError', () => {
    it('should set passwordError to false', () => {
      component.passwordError = true;
      component.hideError();
      expect(component.passwordError).toBeFalse();
    });
  });

  describe('NoCanSave', () => {
    it('should return true when newPassword is empty', () => {
      component.cpPasswordForm.patchValue({ newPassword: '', reEnterNewpassword: 'pass' });
      expect(component.NoCanSave()).toBeTrue();
    });

    it('should return true when reEnterNewpassword is empty', () => {
      component.cpPasswordForm.patchValue({ newPassword: 'pass', reEnterNewpassword: '' });
      expect(component.NoCanSave()).toBeTrue();
    });

    it('should return true when newPassword is only whitespace', () => {
      component.cpPasswordForm.patchValue({ newPassword: '   ', reEnterNewpassword: 'pass' });
      expect(component.NoCanSave()).toBeTrue();
    });

    it('should return true when reEnterNewpassword is only whitespace', () => {
      component.cpPasswordForm.patchValue({ newPassword: 'pass', reEnterNewpassword: '   ' });
      expect(component.NoCanSave()).toBeTrue();
    });

    it('should return false when both fields have values', () => {
      component.cpPasswordForm.patchValue({ newPassword: 'pass', reEnterNewpassword: 'pass' });
      expect(component.NoCanSave()).toBeFalse();
    });
  });

  describe('NotComplex', () => {
    it('should return true for empty string', () => {
      expect(component.NotComplex('')).toBeTrue();
    });

    it('should return true when missing uppercase', () => {
      expect(component.NotComplex('aabb12')).toBeTrue();
    });

    it('should return true when only 1 uppercase', () => {
      expect(component.NotComplex('Aabb12')).toBeTrue();
    });

    it('should return true when missing lowercase', () => {
      expect(component.NotComplex('AABB12')).toBeTrue();
    });

    it('should return true when only 1 lowercase', () => {
      expect(component.NotComplex('AABb12')).toBeTrue();
    });

    it('should return true when missing digits', () => {
      expect(component.NotComplex('AAbb$$')).toBeTrue();
    });

    it('should return true when only 1 digit', () => {
      expect(component.NotComplex('AAbb1$')).toBeTrue();
    });

    it('should return false when password meets all complexity requirements', () => {
      expect(component.NotComplex('AAbb12')).toBeFalse();
    });

    it('should return true when control characters are present', () => {
      // Control char (code 1) makes control >= 1
      expect(component.NotComplex('AAbb12\x01')).toBeTrue();
    });

    it('should return true for characters above code 126', () => {
      // char code 127+ counts as control
      expect(component.NotComplex('AAbb12\x7F')).toBeTrue();
    });
  });

  describe('createErrorMessage', () => {
    beforeEach(() => {
      component['passwordInfo'] = { MinNumberChars: 6, MaxNumberChars: 20, RequireComplexPasswords: true } as any;
    });

    it('should return early when passwordInfo is falsy', () => {
      component['passwordInfo'] = null as any;
      component.createErrorMessage();
      expect(component.passwordMessage).toBe('');
    });

    it('should set length error when newPassword is too short', () => {
      component.cpPasswordForm.patchValue({ newPassword: 'ab', reEnterNewpassword: 'ab' });
      component.createErrorMessage();
      expect(component.passwordMessage).toContain('between 6 and 20');
    });

    it('should set length error when newPassword is too long', () => {
      component.cpPasswordForm.patchValue({ newPassword: 'a'.repeat(21), reEnterNewpassword: 'a'.repeat(21) });
      component.createErrorMessage();
      expect(component.passwordMessage).toContain('between 6 and 20');
    });

    it('should set complexity error when password is not complex enough', () => {
      component.cpPasswordForm.patchValue({ newPassword: 'abcdefg', reEnterNewpassword: 'abcdefg' });
      component.createErrorMessage();
      expect(component.passwordMessage).toContain('2 Upper case');
    });

    it('should not set complexity error when RequireComplexPasswords is false', () => {
      component['passwordInfo'] = { MinNumberChars: 6, MaxNumberChars: 20, RequireComplexPasswords: false } as any;
      component.cpPasswordForm.patchValue({ newPassword: 'abcdefg', reEnterNewpassword: 'abcdefg' });
      component.createErrorMessage();
      expect(component.passwordMessage).not.toContain('2 Upper case');
    });

    it('should set length error for reEnterNewpassword when newPassword length is valid but reEnter is too short', () => {
      component.cpPasswordForm.patchValue({ newPassword: 'AAbb12', reEnterNewpassword: 'ab' });
      component.createErrorMessage();
      expect(component.passwordMessage).toContain('between 6 and 20');
    });

    it('should not duplicate length error when both passwords fail length check', () => {
      component.cpPasswordForm.patchValue({ newPassword: 'ab', reEnterNewpassword: 'cd' });
      component.createErrorMessage();
      // lengthTextUsed flag prevents duplicate
      const matches = component.passwordMessage.match(/between 6 and 20/g);
      expect(matches?.length).toBe(1);
    });

    it('should set mismatch error when both passwords have length > 0 but differ', () => {
      component.cpPasswordForm.patchValue({ newPassword: 'AAbb12', reEnterNewpassword: 'AAbb13' });
      component.createErrorMessage();
      expect(component.passwordMessage).toContain('do not match');
    });

    it('should not set mismatch error when newPassword is empty', () => {
      component.cpPasswordForm.patchValue({ newPassword: '', reEnterNewpassword: 'AAbb12' });
      component.createErrorMessage();
      expect(component.passwordMessage).not.toContain('do not match');
    });

    it('should not set mismatch error when reEnterNewpassword is empty', () => {
      component.cpPasswordForm.patchValue({ newPassword: 'AAbb12', reEnterNewpassword: '' });
      component.createErrorMessage();
      expect(component.passwordMessage).not.toContain('do not match');
    });

    it('should set passwordError to true when there are errors', () => {
      component.cpPasswordForm.patchValue({ newPassword: 'ab', reEnterNewpassword: 'cd' });
      component.createErrorMessage();
      expect(component.passwordError).toBeTrue();
    });

    it('should set passwordError to false when no errors', () => {
      component.cpPasswordForm.patchValue({ newPassword: 'AAbb12', reEnterNewpassword: 'AAbb12' });
      component.createErrorMessage();
      expect(component.passwordError).toBeFalse();
    });

    it('should not set mismatch error when passwords match', () => {
      component.cpPasswordForm.patchValue({ newPassword: 'AAbb12', reEnterNewpassword: 'AAbb12' });
      component.createErrorMessage();
      expect(component.passwordMessage).not.toContain('do not match');
    });
  });

  describe('savePassword', () => {
    beforeEach(() => {
      component['passwordInfo'] = { MinNumberChars: 6, MaxNumberChars: 20, RequireComplexPasswords: true } as any;
      component.cpPasswordForm.patchValue({ newPassword: 'AAbb12', reEnterNewpassword: 'AAbb12' });
      component['userName'] = 'TestUser';
    });

    it('should call createErrorMessage', () => {
      const spy = spyOn(component, 'createErrorMessage').and.callThrough();
      component.savePassword();
      expect(spy).toHaveBeenCalled();
    });

    it('should call encryptString when no validation errors', () => {
      component.savePassword();
      expect(mockAuthenticationService.encryptString).toHaveBeenCalledWith('AAbb12');
    });

    it('should not call encryptString when there are validation errors', () => {
      component.cpPasswordForm.patchValue({ newPassword: 'ab', reEnterNewpassword: 'ab' });
      component.savePassword();
      // encryptString returns of('') when passwordMessage is not empty
      expect(mockAuthenticationService.encryptString).not.toHaveBeenCalled();
    });

    it('should call userPasswordChange with correct params on successful encryption', () => {
      component.savePassword();
      expect(mockAuthService.userPasswordChange).toHaveBeenCalledWith('valid-token', 'TestUser', 'encryptedPwd');
    });

    it('should set passwordError to true when passwordMessage is not empty after encryption', () => {
      component.cpPasswordForm.patchValue({ newPassword: 'ab', reEnterNewpassword: 'ab' });
      mockAuthenticationService.encryptString.and.returnValue(of('encrypted'));
      component.savePassword();
      expect(component.passwordError).toBeTrue();
    });

    it('should set error message when encryption result is null', () => {
      mockAuthenticationService.encryptString.and.returnValue(of(null));
      component.savePassword();
      expect(component.passwordMessage).toBe('Error while Encrypt password');
      expect(component.passwordSaveMessage).toBe('Error while Encrypt password');
      expect(component.passwordError).toBeTrue();
    });

    it('should not call userPasswordChange when resetPasswordToken is null', () => {
      mockAuthenticationService.resetPasswordToken = null;
      component.savePassword();
      expect(mockAuthService.userPasswordChange).not.toHaveBeenCalled();
    });

    it('should handle error from userPasswordChange', () => {
      mockAuthService.userPasswordChange.and.returnValue(throwError(() => new Error('API error')));
      component.savePassword();
      expect(component.passwordMessage).toBe('Error while updating password');
      expect(component.passwordError).toBeTrue();
    });
  });

  describe('handlePasswordChangeResult (via savePassword)', () => {
    beforeEach(() => {
      component['passwordInfo'] = { MinNumberChars: 6, MaxNumberChars: 20, RequireComplexPasswords: true } as any;
      component.cpPasswordForm.patchValue({ newPassword: 'AAbb12', reEnterNewpassword: 'AAbb12' });
      component['userName'] = 'TestUser';
    });

    it('should call openMessage on OK response', () => {
      mockAuthService.userPasswordChange.and.returnValue(of('OK'));
      const spy = spyOn(component, 'openMessage');
      component.savePassword();
      expect(spy).toHaveBeenCalled();
    });

    it('should set passwordMessage for DoesNotMatch response', () => {
      mockAuthService.userPasswordChange.and.returnValue(of('DoesNotMatch'));
      component.savePassword();
      expect(component.passwordMessage).toBe('Old password is incorrect.');
      expect(component.passwordError).toBeTrue();
    });

    it('should set passwordMessage for ExistsInHistory response', () => {
      mockAuthService.userPasswordChange.and.returnValue(of('ExistsInHistory'));
      component.savePassword();
      expect(component.passwordMessage).toContain('cannot be the same as a previous password');
      expect(component.passwordError).toBeTrue();
    });

    it('should set passwordMessage for OlderThanMinAgeSiteParam response', () => {
      mockAuthService.userPasswordChange.and.returnValue(of('OlderThanMinAgeSiteParam'));
      component.savePassword();
      expect(component.passwordMessage).toContain('minimum age requirement');
      expect(component.passwordError).toBeTrue();
    });

    it('should set passwordMessage for unexpected response', () => {
      mockAuthService.userPasswordChange.and.returnValue(of('UnknownStatus'));
      component.savePassword();
      expect(component.passwordMessage).toBe('Unexpected response: UnknownStatus');
      expect(component.passwordError).toBeTrue();
    });

    it('should set passwordSaveMessage equal to passwordMessage', () => {
      mockAuthService.userPasswordChange.and.returnValue(of('DoesNotMatch'));
      component.savePassword();
      expect(component.passwordSaveMessage).toBe(component.passwordMessage);
    });

    it('should set passwordError to false when OK (passwordMessage is empty after openMessage)', () => {
      mockAuthService.userPasswordChange.and.returnValue(of('OK'));
      spyOn(component, 'openMessage');
      component.savePassword();
      // passwordMessage remains '' (set by createErrorMessage reset), so length is 0
      expect(component.passwordSaveMessage).toBe('');
    });
  });

  describe('openMessage', () => {
    beforeEach(() => {
      mockModalService.onHidden = new Subject();
      mockAuthenticationService.logout.calls.reset();
    });

    it('should call modalService.show with MessageComponent', () => {
      component.openMessage('Title', 'Message text', MessageIcon.success);
      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should call authenticationService.logout when formclosed is true on modal hidden', () => {
      mockModalService.show.and.returnValue({ content: { formclosed: true } });
      component.openMessage('Title', 'Message text', MessageIcon.success);
      (mockModalService.onHidden as Subject<any>).next(null);
      expect(mockAuthenticationService.logout).toHaveBeenCalled();
    });

    it('should not call logout when formclosed is false on modal hidden', () => {
      mockModalService.show.and.returnValue({ content: { formclosed: false } });
      component.openMessage('Title', 'Message text', MessageIcon.success);
      (mockModalService.onHidden as Subject<any>).next(null);
      expect(mockAuthenticationService.logout).not.toHaveBeenCalled();
    });
  });

  describe('sanitizeHTML', () => {
    it('should call sanitizer.sanitize with HTML context', () => {
      component.sanitizeHTML('<b>test</b>');
      expect(mockSanitizer.sanitize).toHaveBeenCalledWith(SecurityContext.HTML, '<b>test</b>');
    });

    it('should return sanitized value', () => {
      mockSanitizer.sanitize.and.returnValue('sanitized');
      expect(component.sanitizeHTML('input')).toBe('sanitized');
    });
  });

  describe('footerLinkClicked', () => {
    let windowOpenSpy: jasmine.Spy;

    beforeEach(() => {
      windowOpenSpy = spyOn(window, 'open');
    });

    it('should open symplr customer-support URL when detail is contact', () => {
      component.footerLinkClicked({ detail: 'contact' });
      expect(windowOpenSpy).toHaveBeenCalledWith('http://www.symplr.com/customer-support', '_blank');
    });

    it('should open base symplr URL when detail is not contact', () => {
      component.footerLinkClicked({ detail: 'other' });
      expect(windowOpenSpy).toHaveBeenCalledWith('http://www.symplr.com', '_blank');
    });
  });

  describe('getPasswordInfo (via ngOnInit)', () => {
    it('should set passwordInfo from service response', () => {
      component.ngOnInit();
      expect(component['passwordInfo']).toEqual({ MinNumberChars: 6, MaxNumberChars: 20, RequireComplexPasswords: true } as any);
    });
  });

  describe('addText (via createErrorMessage)', () => {
    it('should add line break when old message is not empty', () => {
      component['passwordInfo'] = { MinNumberChars: 6, MaxNumberChars: 20, RequireComplexPasswords: true } as any;
      // Both too short and not complex => two messages joined by <br/>
      component.cpPasswordForm.patchValue({ newPassword: 'ab', reEnterNewpassword: 'ab' });
      component.createErrorMessage();
      expect(component.passwordMessage).toContain('<br/>');
    });

    it('should not add line break when old message is empty', () => {
      component['passwordInfo'] = { MinNumberChars: 6, MaxNumberChars: 20, RequireComplexPasswords: false } as any;
      component.cpPasswordForm.patchValue({ newPassword: 'ab', reEnterNewpassword: 'AAbb12' });
      component.createErrorMessage();
      // Only length error, no <br/> prefix
      expect(component.passwordMessage.startsWith('<br/>')).toBeFalse();
    });
  });
});
