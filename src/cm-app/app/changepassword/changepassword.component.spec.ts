import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA, Directive } from '@angular/core';
import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MidasUser } from 'src/cm-model/user';
import { AuthenticationService } from 'src/cm-services/public-api';
import { of, throwError } from 'rxjs';
import { ChangepasswordComponent } from './changepassword.component';
import * as testData from '../test-data/variables';
import { HelpService } from 'src/cm-help/service/help.service';
import { ToastrModule } from 'ngx-toastr';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
  HomeService as ApiHomeService,
} from 'projects/cm-midas-api';

@Directive()
class MockAuthenticationService extends AuthenticationService {
  getUser() {
    return testData.midasUser;
  }

  loadUser() {
    return of(testData.midasUser);
  }
}

describe('ChangepasswordComponent', () => {
  let authService: AuthenticationService;
  let component: ChangepasswordComponent;
  let fixture: ComponentFixture<ChangepasswordComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [ChangepasswordComponent],
      imports: [
        ReactiveFormsModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        HttpClientTestingModule,
        CmCoreModule,
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: UntypedFormBuilder, useValue: formBuilder },
        BsModalService,
        BsModalRef,
        HelpService,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        ApiHomeService,
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(ChangepasswordComponent);
    component = fixture.componentInstance;
    component.midasUser = testData.midasUser;

    component.cpPasswordForm = formBuilder.group({
      oldPassword: ['NSEW', [Validators.minLength(3), Validators.required]],
      newPassword: ['munchkin1', [Validators.minLength(3), Validators.required]],
      reEnterNewpassword: ['munchkin1', [Validators.minLength(3), Validators.required]],
    });
    authService = TestBed.inject(AuthenticationService);

    fixture.detectChanges();
  });

  it('Hide error', () => {
    component.passwordError = true;
    component.hideError();
    expect(component.passwordError).toBeFalsy();
  });

  it('Complexity', () => {
    expect(component.NotComplex('')).toBeTruthy();
    expect(component.NotComplex('abcde')).toBeTruthy();
    expect(component.NotComplex('a1B')).toBeTruthy();
    expect(component.NotComplex('aa11BB')).toBeFalsy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`ngOnDestroy`, () => {
    it(`should hide message`, () => {
      // Arrange
      component.messageRef = new (class MockMessage {
        hide() {
          return true;
        }
      })();
      const hideSpy = spyOn(component.messageRef, 'hide').and.callThrough();

      // Act
      component.ngOnDestroy();

      // Assert
      expect(hideSpy).toHaveBeenCalled();
    });
  });

  describe(`passwordsNotEqual`, () => {
    it(`should determine whether new password and re-entered new password are equal`, () => {
      // Assert
      expect(component.passwordsNotEqual()).not.toEqual(true);
    });
  });

  describe(`CreateErrorMessage`, () => {
    it(`should create error message`, () => {
      // Arrange
      component.passwordSaveMessage = 'test';
      component.passwordMessage = 'test2';
      component.passwordInfo = {
        MinNumberChars: '1',
        MaxNumberChars: '1',
        DaysUntilPasswordExpires: '1',
        DaysUntilPasswordCanChange: '1',
        NumberPasswordsInHistory: '1',
        NumberGraceLogins: '1',
        NumberPasswordAttempts: '1',
        RequireComplexPasswords: true,
        DisplayDateLastSuccessfulLogin: true,
      };

      // Act
      component.createErrorMessage();

      // Assert
      expect(component.passwordMessage).toContain('The password must be between 1 and 1 characters.');
      expect(component.passwordError).toEqual(true);
    });
  });

  xdescribe(`save`, () => {
    it(`should handle error`, () => {
      // Arrange
      component.midasUser = testData.midasUser;
      spyOn(authService, 'saveChangedPassword').and.returnValue(throwError('error'));
      // const consoleLogSpy = spyOn(console, 'log').and.callThrough();

      // Act
      component.savePassword();

      // Assert
      expect(component.errorMessage).not.toEqual('');
    });
  });

  xdescribe(`close`, () => {
    it(`should description determine if password are not equal`, () => {
      // Act
      component.close();

      // Assert
      expect(component.formClosed).toEqual(true);
    });
  });
});
