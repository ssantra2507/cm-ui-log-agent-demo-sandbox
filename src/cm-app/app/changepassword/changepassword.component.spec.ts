import { NO_ERRORS_SCHEMA, SecurityContext } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { of, Subject, throwError } from 'rxjs';
import { DomSanitizer } from '@angular/platform-browser';
import { PasswordChangeResult } from 'projects/cm-midas-api';
import { HelpService } from 'src/cm-help/service/help.service';
import { AuthenticationService } from 'src/cm-services/public-api';
import { MessageIcon } from 'src/cm-core/modal/message/message.component';
import { ChangepasswordComponent } from './changepassword.component';
import * as testData from '../test-data/variables';

describe('ChangepasswordComponent', () => {
  let component: ChangepasswordComponent;
  let fixture: ComponentFixture<ChangepasswordComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();

  const authServiceMock = {
    loggedIn: true,
    getUser: jasmine.createSpy('getUser').and.returnValue(testData.midasUser),
    getPasswordInfo: jasmine.createSpy('getPasswordInfo').and.returnValue(of({
      MinNumberChars: '6',
      MaxNumberChars: '20',
      DaysUntilPasswordExpires: '90',
      DaysUntilPasswordCanChange: '1',
      NumberPasswordsInHistory: '5',
      NumberGraceLogins: '3',
      NumberPasswordAttempts: '5',
      RequireComplexPasswords: true,
      DisplayDateLastSuccessfulLogin: true,
    })),
    encryptString: jasmine.createSpy('encryptString').and.callFake((val: string) => of('encrypted_' + val)),
    saveChangedPassword: jasmine.createSpy('saveChangedPassword').and.returnValue(of(PasswordChangeResult.OK)),
    saveChangedExpiredPassword: jasmine.createSpy('saveChangedExpiredPassword').and.returnValue(of(PasswordChangeResult.OK)),
    logout: jasmine.createSpy('logout'),
  };

  let onHiddenSubject: Subject<any>;
  const modalServiceMock = {
    show: jasmine.createSpy('show').and.returnValue({ content: { formclosed: true }, hide: jasmine.createSpy('messageHide') }),
    onHidden: of(undefined) as any,
  };

  const changepwdRefMock = {
    hide: jasmine.createSpy('hide'),
  };

  const helpServiceMock = {
    loadHelpDocument: jasmine.createSpy('loadHelpDocument'),
  };

  const sanitizerMock = {
    sanitize: jasmine.createSpy('sanitize').and.callFake((_ctx: SecurityContext, data: string) => data),
  };

  beforeEach(async () => {
    // Reset all spies before each test
    authServiceMock.loggedIn = true;
    authServiceMock.getUser.calls.reset();
    authServiceMock.getUser.and.returnValue(testData.midasUser);
    authServiceMock.getPasswordInfo.calls.reset();
    authServiceMock.getPasswordInfo.and.returnValue(of({
      MinNumberChars: '6',
      MaxNumberChars: '20',
      DaysUntilPasswordExpires: '90',
      DaysUntilPasswordCanChange: '1',
      NumberPasswordsInHistory: '5',
      NumberGraceLogins: '3',
      NumberPasswordAttempts: '5',
      RequireComplexPasswords: true,
      DisplayDateLastSuccessfulLogin: true,
    }));
    authServiceMock.encryptString.calls.reset();
    authServiceMock.encryptString.and.callFake((val: string) => of('encrypted_' + val));
    authServiceMock.saveChangedPassword.calls.reset();
    authServiceMock.saveChangedPassword.and.returnValue(of(PasswordChangeResult.OK));
    authServiceMock.saveChangedExpiredPassword.calls.reset();
    authServiceMock.saveChangedExpiredPassword.and.returnValue(of(PasswordChangeResult.OK));
    authServiceMock.logout.calls.reset();
    onHiddenSubject = new Subject<void>();
    modalServiceMock.onHidden = onHiddenSubject.asObservable();
    modalServiceMock.show.calls.reset();
    modalServiceMock.show.and.returnValue({ content: { formclosed: true }, hide: jasmine.createSpy('messageHide') });
    changepwdRefMock.hide.calls.reset();
    helpServiceMock.loadHelpDocument.calls.reset();
    sanitizerMock.sanitize.calls.reset();

    await TestBed.configureTestingModule({
      declarations: [ChangepasswordComponent],
      imports: [ReactiveFormsModule],
      providers: [
        { provide: UntypedFormBuilder, useValue: formBuilder },
        { provide: AuthenticationService, useValue: authServiceMock },
        { provide: BsModalService, useValue: modalServiceMock },
        { provide: BsModalRef, useValue: changepwdRefMock },
        { provide: HelpService, useValue: helpServiceMock },
        { provide: DomSanitizer, useValue: sanitizerMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(ChangepasswordComponent);
    component = fixture.componentInstance;
  });

  describe('INITIAL STATE', () => {
    it('should create the component', () => {
      expect(component).toBeTruthy();
    });

    it('should have default property values', () => {
      expect(component.passwordError).toBeFalse();
      expect(component.passwordMessage).toBe('');
      expect(component.passwordSaveMessage).toBe('');
      expect(component.errorMessage).toBe('');
      expect(component.formSaved).toBeNull();
      expect(component.formClosed).toBeNull();
    });

    it('should have form with required validators', () => {
      expect(component.cpPasswordForm).toBeTruthy();
      expect(component.cpPasswordForm.controls.oldPassword).toBeTruthy();
      expect(component.cpPasswordForm.controls.newPassword).toBeTruthy();
      expect(component.cpPasswordForm.controls.reEnterNewpassword).toBeTruthy();
    });
  });

  describe('ngOnInit', () => {
    it('should set midasUser and call getPasswordInfo when logged in', () => {
      component.ngOnInit();
      expect(authServiceMock.getUser).toHaveBeenCalled();
      expect(component.midasUser).toEqual(testData.midasUser);
      expect(authServiceMock.getPasswordInfo).toHaveBeenCalled();
    });

    it('should NOT set midasUser when not logged in', () => {
      authServiceMock.loggedIn = false;
      component.ngOnInit();
      expect(authServiceMock.getUser).not.toHaveBeenCalled();
      expect(authServiceMock.getPasswordInfo).toHaveBeenCalled();
    });

    it('should store passwordInfo from service response', () => {
      component.ngOnInit();
      expect(component.passwordInfo).toBeTruthy();
      expect(component.passwordInfo.MinNumberChars).toBe('6');
    });
  });

  describe('ngOnDestroy', () => {
    it('should hide messageRef when it exists', () => {
      const mockRef = { hide: jasmine.createSpy('hide') };
      component.messageRef = mockRef;
      component.ngOnDestroy();
      expect(mockRef.hide).toHaveBeenCalled();
    });

    it('should not throw when messageRef is undefined', () => {
      component.messageRef = undefined;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });

  describe('passwordsNotEqual', () => {
    it('should return false when passwords match', () => {
      component.cpPasswordForm.controls.newPassword.setValue('AAbb11');
      component.cpPasswordForm.controls.reEnterNewpassword.setValue('AAbb11');
      expect(component.passwordsNotEqual()).toBeFalse();
    });

    it('should return true when passwords differ', () => {
      component.cpPasswordForm.controls.newPassword.setValue('AAbb11');
      component.cpPasswordForm.controls.reEnterNewpassword.setValue('different');
      expect(component.passwordsNotEqual()).toBeTrue();
    });
  });

  describe('hideError', () => {
    it('should set passwordError to false', () => {
      component.passwordError = true;
      component.hideError();
      expect(component.passwordError).toBeFalse();
    });
  });

  describe('NotComplex', () => {
    it('should return true for empty string', () => {
      expect(component.NotComplex('')).toBeTrue();
    });

    it('should return true for only lowercase', () => {
      expect(component.NotComplex('abcde')).toBeTrue();
    });

    it('should return true for insufficient complexity (1 upper, 1 lower, 1 digit)', () => {
      expect(component.NotComplex('a1B')).toBeTrue();
    });

    it('should return false for complex password (2 upper, 2 lower, 2 digits)', () => {
      expect(component.NotComplex('aa11BB')).toBeFalse();
    });

    it('should return true when control characters are present', () => {
      // char code 0-31 or >126 are control chars
      const controlChar = String.fromCharCode(1);
      expect(component.NotComplex('AA11bb' + controlChar)).toBeTrue();
    });

    it('should return true for only digits', () => {
      expect(component.NotComplex('123456')).toBeTrue();
    });

    it('should return true for only uppercase', () => {
      expect(component.NotComplex('ABCDEF')).toBeTrue();
    });
  });

  describe('NoCanSave', () => {
    it('should return true when oldPassword is empty', () => {
      component.cpPasswordForm.controls.oldPassword.setValue('');
      component.cpPasswordForm.controls.newPassword.setValue('AAbb11');
      component.cpPasswordForm.controls.reEnterNewpassword.setValue('AAbb11');
      expect(component.NoCanSave()).toBeTrue();
    });

    it('should return true when newPassword is empty', () => {
      component.cpPasswordForm.controls.oldPassword.setValue('old');
      component.cpPasswordForm.controls.newPassword.setValue('');
      component.cpPasswordForm.controls.reEnterNewpassword.setValue('AAbb11');
      expect(component.NoCanSave()).toBeTrue();
    });

    it('should return true when reEnterNewpassword is empty', () => {
      component.cpPasswordForm.controls.oldPassword.setValue('old');
      component.cpPasswordForm.controls.newPassword.setValue('AAbb11');
      component.cpPasswordForm.controls.reEnterNewpassword.setValue('');
      expect(component.NoCanSave()).toBeTrue();
    });

    it('should return false when all fields are filled', () => {
      component.cpPasswordForm.controls.oldPassword.setValue('old');
      component.cpPasswordForm.controls.newPassword.setValue('AAbb11');
      component.cpPasswordForm.controls.reEnterNewpassword.setValue('AAbb11');
      expect(component.NoCanSave()).toBeFalse();
    });
  });

  describe('createErrorMessage', () => {
    beforeEach(() => {
      component.passwordInfo = {
        MinNumberChars: '6',
        MaxNumberChars: '20',
        RequireComplexPasswords: true,
        DaysUntilPasswordExpires: '90',
        DaysUntilPasswordCanChange: '1',
        NumberPasswordsInHistory: '5',
        NumberGraceLogins: '3',
        NumberPasswordAttempts: '5',
        DisplayDateLastSuccessfulLogin: true,
      };
    });

    it('should return early if passwordInfo is undefined', () => {
      component.passwordInfo = undefined;
      component.passwordMessage = 'existing';
      component.createErrorMessage();
      // passwordMessage is reset to '' at the start, but then returns early
      expect(component.passwordMessage).toBe('');
    });

    it('should set length error when newPassword is too short', () => {
      component.cpPasswordForm.controls.oldPassword.setValue('old');
      component.cpPasswordForm.controls.newPassword.setValue('ab');
      component.cpPasswordForm.controls.reEnterNewpassword.setValue('ab');
      component.createErrorMessage();
      expect(component.passwordMessage).toContain('The password must be between 6 and 20 characters.');
    });

    it('should set length error when newPassword is too long', () => {
      component.cpPasswordForm.controls.oldPassword.setValue('old');
      component.cpPasswordForm.controls.newPassword.setValue('a'.repeat(25));
      component.cpPasswordForm.controls.reEnterNewpassword.setValue('a'.repeat(25));
      component.createErrorMessage();
      expect(component.passwordMessage).toContain('The password must be between 6 and 20 characters.');
    });

    it('should set complexity error when RequireComplexPasswords is true and password is not complex', () => {
      component.cpPasswordForm.controls.oldPassword.setValue('old');
      component.cpPasswordForm.controls.newPassword.setValue('abcdefgh');
      component.cpPasswordForm.controls.reEnterNewpassword.setValue('abcdefgh');
      component.createErrorMessage();
      expect(component.passwordMessage).toContain('New password must contain at least');
    });

    it('should NOT set complexity error when RequireComplexPasswords is false', () => {
      component.passwordInfo.RequireComplexPasswords = false;
      component.cpPasswordForm.controls.oldPassword.setValue('old');
      component.cpPasswordForm.controls.newPassword.setValue('abcdefgh');
      component.cpPasswordForm.controls.reEnterNewpassword.setValue('abcdefgh');
      component.createErrorMessage();
      expect(component.passwordMessage).not.toContain('New password must contain at least');
    });

    it('should set length error from reEnterNewpassword when newPassword length is valid but reEnter is too short', () => {
      component.cpPasswordForm.controls.oldPassword.setValue('old');
      component.cpPasswordForm.controls.newPassword.setValue('AAbb11xx');
      component.cpPasswordForm.controls.reEnterNewpassword.setValue('ab');
      component.createErrorMessage();
      expect(component.passwordMessage).toContain('The password must be between 6 and 20 characters.');
    });

    it('should NOT duplicate length text when newPassword already triggered lengthTextUsed', () => {
      component.cpPasswordForm.controls.oldPassword.setValue('old');
      component.cpPasswordForm.controls.newPassword.setValue('ab');
      component.cpPasswordForm.controls.reEnterNewpassword.setValue('cd');
      component.createErrorMessage();
      // Length text should appear only once
      const occurrences = component.passwordMessage.split('The password must be between').length - 1;
      expect(occurrences).toBe(1);
    });

    it('should set error when new password equals old password', () => {
      component.cpPasswordForm.controls.oldPassword.setValue('AAbb11xx');
      component.cpPasswordForm.controls.newPassword.setValue('AAbb11xx');
      component.cpPasswordForm.controls.reEnterNewpassword.setValue('AAbb11xx');
      component.createErrorMessage();
      expect(component.passwordMessage).toContain('The new password is the same as the old one.');
    });

    it('should NOT set same-as-old error when oldPassword is empty', () => {
      component.cpPasswordForm.controls.oldPassword.setValue('');
      component.cpPasswordForm.controls.newPassword.setValue('');
      component.cpPasswordForm.controls.reEnterNewpassword.setValue('');
      component.createErrorMessage();
      expect(component.passwordMessage).not.toContain('The new password is the same as the old one.');
    });

    it('should set mismatch error when new passwords do not match', () => {
      component.cpPasswordForm.controls.oldPassword.setValue('old');
      component.cpPasswordForm.controls.newPassword.setValue('AAbb11xx');
      component.cpPasswordForm.controls.reEnterNewpassword.setValue('AAbb11yy');
      component.createErrorMessage();
      expect(component.passwordMessage).toContain('The new passwords do not match.');
    });

    it('should NOT set mismatch error when newPassword is empty', () => {
      component.cpPasswordForm.controls.oldPassword.setValue('old');
      component.cpPasswordForm.controls.newPassword.setValue('');
      component.cpPasswordForm.controls.reEnterNewpassword.setValue('AAbb11yy');
      component.createErrorMessage();
      expect(component.passwordMessage).not.toContain('The new passwords do not match.');
    });

    it('should set passwordError to true when there are errors', () => {
      component.cpPasswordForm.controls.oldPassword.setValue('old');
      component.cpPasswordForm.controls.newPassword.setValue('ab');
      component.cpPasswordForm.controls.reEnterNewpassword.setValue('ab');
      component.createErrorMessage();
      expect(component.passwordError).toBeTrue();
    });

    it('should set passwordError to false when no errors', () => {
      component.cpPasswordForm.controls.oldPassword.setValue('old');
      component.cpPasswordForm.controls.newPassword.setValue('AAbb11xx');
      component.cpPasswordForm.controls.reEnterNewpassword.setValue('AAbb11xx');
      component.createErrorMessage();
      expect(component.passwordError).toBeFalse();
    });

    it('should combine multiple errors with <br/>', () => {
      component.cpPasswordForm.controls.oldPassword.setValue('old');
      component.cpPasswordForm.controls.newPassword.setValue('ab');
      component.cpPasswordForm.controls.reEnterNewpassword.setValue('cd');
      component.createErrorMessage();
      expect(component.passwordMessage).toContain('<br/>');
    });
  });

  describe('addText (private)', () => {
    it('should append text without break when old is empty', () => {
      const result = component['addText']('', 'hello');
      expect(result).toBe('hello');
    });

    it('should append text with break when old is not empty', () => {
      const result = component['addText']('existing', 'new');
      expect(result).toBe('existing<br/>new');
    });
  });

  describe('savePassword', () => {
    beforeEach(() => {
      component.passwordInfo = {
        MinNumberChars: '6',
        MaxNumberChars: '20',
        RequireComplexPasswords: false,
        DaysUntilPasswordExpires: '90',
        DaysUntilPasswordCanChange: '1',
        NumberPasswordsInHistory: '5',
        NumberGraceLogins: '3',
        NumberPasswordAttempts: '5',
        DisplayDateLastSuccessfulLogin: true,
      };
      component.cpPasswordForm.controls.oldPassword.setValue('oldPass1');
      component.cpPasswordForm.controls.newPassword.setValue('AAbb11xx');
      component.cpPasswordForm.controls.reEnterNewpassword.setValue('AAbb11xx');
    });

    it('should call encryptString for old and new passwords', () => {
      component.midasUser = testData.midasUser;
      component.savePassword();
      expect(authServiceMock.encryptString).toHaveBeenCalledWith('oldPass1');
      expect(authServiceMock.encryptString).toHaveBeenCalledWith('AAbb11xx');
    });

    it('should call saveChangedPassword when midasUser is set and no errors', () => {
      component.midasUser = testData.midasUser;
      component.savePassword();
      expect(authServiceMock.saveChangedPassword).toHaveBeenCalledWith('encrypted_oldPass1', 'encrypted_AAbb11xx');
    });

    it('should call saveChangedExpiredPassword when midasUser is falsy', () => {
      component.midasUser = undefined;
      component.username = 'testuser';
      component.savePassword();
      expect(authServiceMock.saveChangedExpiredPassword).toHaveBeenCalledWith('testuser', 'encrypted_oldPass1', 'encrypted_AAbb11xx');
    });

    it('should set passwordError when createErrorMessage produces errors', () => {
      component.cpPasswordForm.controls.newPassword.setValue('ab');
      component.cpPasswordForm.controls.reEnterNewpassword.setValue('ab');
      component.savePassword();
      expect(component.passwordError).toBeTrue();
      expect(authServiceMock.saveChangedPassword).not.toHaveBeenCalled();
    });

    it('should handle encrypt returning null', () => {
      authServiceMock.encryptString.and.returnValue(of(null));
      component.midasUser = testData.midasUser;
      component.savePassword();
      expect(component.passwordMessage).toBe('Error while Encrypt password');
      expect(component.passwordSaveMessage).toBe('Error while Encrypt password');
      expect(component.passwordError).toBeTrue();
      expect(component.errorMessage).toBe('Error while Encrypt password');
    });

    it('should handle saveChangedPassword error', () => {
      component.midasUser = testData.midasUser;
      authServiceMock.saveChangedPassword.and.returnValue(throwError('save error'));
      component.savePassword();
      expect(component.passwordMessage).toBe('Error while updating password');
      expect(component.passwordSaveMessage).toBe('Error while updating password');
      expect(component.passwordError).toBeTrue();
      expect(component.errorMessage).toBe('save error');
    });

    it('should handle saveChangedExpiredPassword error', () => {
      component.midasUser = undefined;
      component.username = 'testuser';
      authServiceMock.saveChangedExpiredPassword.and.returnValue(throwError('expired error'));
      component.savePassword();
      expect(component.passwordMessage).toBe('Error while updating password');
      expect(component.passwordSaveMessage).toBe('Error while updating password');
      expect(component.passwordError).toBeTrue();
      expect(component.errorMessage).toBe('Error while updating password');
    });
  });

  describe('handlePasswordChangeResult (private)', () => {
    it('should call openMessage on OK result', () => {
      spyOn(component, 'openMessage');
      component['handlePasswordChangeResult'](PasswordChangeResult.OK);
      expect(component.openMessage).toHaveBeenCalled();
    });

    it('should set message for DoesNotMatch', () => {
      component['handlePasswordChangeResult'](PasswordChangeResult.DoesNotMatch);
      expect(component.passwordMessage).toBe('Old password is incorrect.');
      expect(component.passwordSaveMessage).toBe('Old password is incorrect.');
      expect(component.passwordError).toBeTrue();
    });

    it('should set message for ExistsInHistory', () => {
      component['handlePasswordChangeResult'](PasswordChangeResult.ExistsInHistory);
      expect(component.passwordMessage).toBe('The new password cannot be the same as a previous password.');
      expect(component.passwordError).toBeTrue();
    });

    it('should set message for OlderThanMinAgeSiteParam', () => {
      component['handlePasswordChangeResult'](PasswordChangeResult.OlderThanMinAgeSiteParam);
      expect(component.passwordMessage).toContain('minimum age requirement');
      expect(component.passwordError).toBeTrue();
    });

    it('should set message for unexpected/default response', () => {
      component['handlePasswordChangeResult']('UnknownValue' as any);
      expect(component.passwordMessage).toContain('Unexpected response:');
      expect(component.passwordError).toBeTrue();
    });

    it('should set passwordError to false on OK (no message produced)', () => {
      spyOn(component, 'openMessage');
      component.passwordMessage = '';
      component['handlePasswordChangeResult'](PasswordChangeResult.OK);
      // passwordMessage stays '' since OK doesn't set it, so passwordError = false
      expect(component.passwordError).toBeFalse();
    });
  });

  describe('close', () => {
    it('should set formClosed to true and hide modal', () => {
      component.close();
      expect(component.formClosed).toBeTrue();
      expect(changepwdRefMock.hide).toHaveBeenCalled();
    });
  });

  describe('openMessage', () => {
    it('should show modal with correct parameters', () => {
      component.openMessage('Title', 'Message', MessageIcon.success);
      expect(modalServiceMock.show).toHaveBeenCalled();
      expect(component.messageRef).toBeTruthy();
      // Clean up messageRef to prevent ngOnDestroy errors
      component.messageRef = undefined;
    });

    it('should logout and close on modal hidden when formclosed is true', () => {
      modalServiceMock.show.and.returnValue({ content: { formclosed: true }, hide: jasmine.createSpy('messageHide') });
      component.openMessage('Title', 'Message', MessageIcon.success);
      onHiddenSubject.next(undefined);
      expect(component.formSaved).toBeTrue();
      expect(changepwdRefMock.hide).toHaveBeenCalled();
      expect(authServiceMock.logout).toHaveBeenCalled();
      component.messageRef = undefined;
    });

    it('should NOT logout when formclosed is false', () => {
      modalServiceMock.show.and.returnValue({ content: { formclosed: false }, hide: jasmine.createSpy('messageHide') });
      component.openMessage('Title', 'Message', MessageIcon.success);
      onHiddenSubject.next(undefined);
      expect(authServiceMock.logout).not.toHaveBeenCalled();
      component.messageRef = undefined;
    });
  });

  describe('loadHelpDocument', () => {
    it('should call helpService with correct key', () => {
      component.loadHelpDocument();
      expect(helpServiceMock.loadHelpDocument).toHaveBeenCalledWith('ChangePassword_ChangePW');
    });
  });

  describe('sanitizeHTML', () => {
    it('should call sanitizer with HTML context', () => {
      component.sanitizeHTML('<b>test</b>');
      expect(sanitizerMock.sanitize).toHaveBeenCalledWith(SecurityContext.HTML, '<b>test</b>');
    });

    it('should return sanitized value', () => {
      sanitizerMock.sanitize.and.returnValue('clean');
      const result = component.sanitizeHTML('<script>alert(1)</script>');
      expect(result).toBe('clean');
    });
  });
});
