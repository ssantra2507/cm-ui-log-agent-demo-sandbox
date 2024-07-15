import { TestBed, inject } from '@angular/core/testing';
import { AuthenticationService } from 'src/app/cm-services/public-api';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { Type } from '@angular/core';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { HttpClient } from '@angular/common/http';
import * as testData from 'src/app/cm-app/test-data/variables';
import { Keepalive } from '@ng-idle/keepalive';
import { of, throwError } from 'rxjs';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { ModalModule } from 'ngx-bootstrap/modal';
import { ToastrModule } from 'ngx-toastr';
import { AuthService, CoreService as apiCoreService, FocusDefnType } from 'projects/cm-midas-api';
import { CoreService } from '../core/core.service';

class TestingComponent {}

describe('AuthenticationService', () => {
  let service: AuthenticationService;
  let http: HttpClient;
  let keepAlive: Keepalive;
  let router: Router;
  let httpTestingController: HttpTestingController;
  let authService: AuthService;
  let coreService: CoreService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [
        RouterTestingModule.withRoutes([
          { path: 'login', component: TestingComponent },
          { path: 'home', component: TestingComponent },
          { path: 'worklist', component: TestingComponent },
          { path: 'rde/home', component: TestingComponent },
          { path: 'rde', component: TestingComponent },
          { path: 'rde/login', component: TestingComponent },
        ]),
        HttpClientTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ModalModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      providers: [
        AuthenticationService,
        BsModalService,
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ returnUrl: 'test' }),
            },
          },
        },
        AuthService,
        CoreService,
        apiCoreService,
      ],
    });

    httpTestingController = TestBed.inject(HttpTestingController as Type<HttpTestingController>);
  });

  beforeEach(() => {
    service = TestBed.inject(AuthenticationService);
    http = TestBed.inject(HttpClient);
    keepAlive = TestBed.inject(Keepalive);
    router = TestBed.inject(Router);
    authService = TestBed.inject(AuthService);
    coreService = TestBed.inject(CoreService);
  });

  beforeEach(() => {
    // Set the midas user
    service.setUser(testData.midasUser);
  });

  it('should be created', inject([AuthenticationService], (service: AuthenticationService) => {
    expect(service).toBeTruthy();
  }));

  describe(`getPasswordInfo`, () => {
    it(`should get Password Info`, () => {
      // Arrange
      const getPasswordInfoSpy = spyOn(authService, 'getPasswordInfo').and.callThrough();

      // Act
      service.getPasswordInfo();

      // Assert
      expect(getPasswordInfoSpy).toHaveBeenCalled();
    });
  });

  xdescribe(`getSideBarState`, () => {
    it(`should get Side Bar State`, () => {
      // Assert
      expect(service.getSideBarState()).toEqual(true);
    });
  });

  describe(`setSideBarState`, () => {
    it(`should set Side Bar State`, () => {
      // Act
      service.setSideBarState(true, true);

      // Assert
      expect(service.getSideBarState()).toEqual(true);
    });

    it(`should set Side Bar State`, () => {
      // Act
      service.setSideBarState(false, false);

      // Assert
      expect(service.getSideBarState()).toEqual(false);
    });
  });

  describe(`getUser`, () => {
    it(`should get User`, () => {
      // Act
      service.setUser(testData.midasUser);
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(testData.midasUser));

      // Assert
      expect(service.getUser()).toBeTruthy();
    });
  });

  describe(`getSessionId`, () => {
    it(`should get Session Id`, () => {
      // Act
      service.setUser(testData.midasUser);

      // Assert
      expect(service.getSessionId()).toEqual(1);
    });
  });

  describe(`setUser`, () => {
    it(`should set User`, () => {
      // Arrange
      const setItemSpy = spyOn(sessionStorage, 'setItem').and.callThrough();

      // Act
      service.setUser(testData.midasUser);

      // Assert
      expect(setItemSpy).toHaveBeenCalled();
    });
  });

  describe(`isUserLoggedIn`, () => {
    it(`should description`, () => {
      // Assert
      expect(service.isUserLoggedIn()).toEqual(false);
    });
  });

  describe(`saveChangedPassword`, () => {
    it(`should save Changed Password`, () => {
      // Arrange
      const changePasswordSpy = spyOn(authService, 'changePassword').and.callThrough();

      // Act
      service.saveChangedPassword('test', 'test2');

      // Assert
      expect(changePasswordSpy).toHaveBeenCalled();
    });
  });

  describe(`loadUser`, () => {
    it(`should description`, () => {
      // Arrange
      const loadUserSpy = spyOn(authService, 'loadUser').and.callThrough();

      // Act
      service.loadUser();

      // Assert
      expect(loadUserSpy).toHaveBeenCalled();
    });
  });

  describe(`isAuthenticated`, () => {
    it(`should is Authenticated`, () => {
      // Assert
      expect(service.isAuthenticated()).toEqual(false);
    });
  });

  describe(`authenticateWithCurrentUser`, () => {
    it(`should authenticate With Current User`, () => {
      // Arrange
      const loginSpy = spyOn(service, 'login').and.callThrough();

      // Act
      service.authenticateWithCurrentUser();

      // Assert
      expect(loginSpy).toHaveBeenCalled();
    });
  });

  describe(`encryptString`, () => {
    it(`should encrypt String`, () => {
      // Assert
      expect(service.encryptString('test')).toBeTruthy();
    });
  });

  describe(`encryptCOWString`, () => {
    it(`encryptCOWString data`, () => {
      // Arrange
      const getCOWString = spyOn(authService, 'encryptCOWString').and.callThrough();

      // Act
      service.encryptCOWString('test');

      // Assert
      expect(getCOWString).toHaveBeenCalled();
    });
  });

  describe(`loginRDEForm`, () => {
    it(`loginRDEForm data`, () => {
      // Arrange
      const getRDEForm = spyOn(service, 'loginRDEForm').and.callThrough();

      // Act
      service.loginRDEForm('test');

      // Assert
      expect(getRDEForm).toHaveBeenCalled();
    });
  });

  describe(`hasFunctionOrWorklistFunctionSecurity`, () => {
    it(`should determine if it has Function Or Worklist Function Security`, () => {
      // Assert
      expect(service.hasFunctionOrWorklistFunctionSecurity('RE', true, true)).toEqual(false);
      expect(service.hasFunctionOrWorklistFunctionSecurity('RE')).toEqual(false);
    });
  });

  describe(`actDirUsernameVerify`, () => {
    it(`should act Dir Username Verify`, () => {
      // Arrange
      const activeDirectoryUserNameVerifySpy = spyOn(authService, 'activeDirectoryUserNameVerify').and.callThrough();

      // Act
      service.actDirUsernameVerify('test', 'test');

      // Assert
      expect(activeDirectoryUserNameVerifySpy).toHaveBeenCalled();
    });
  });

  describe(`registerADUser`, () => {
    it(`should register AD User`, () => {
      // Arrange
      const registerADUserSpy = spyOn(authService, 'registerADUser').and.callThrough();

      // Act
      service.registerADUser('test', 'test', 'test', 'test');

      // Assert
      expect(registerADUserSpy).toHaveBeenCalled();
    });
  });

  describe(`isGuestUser`, () => {
    it(`should determine if user is a Guest User`, () => {
      // Arrange

      // Act

      // Assert
      expect(service.isGuestUser()).toEqual(false);
    });
  });

  describe(`getHyperLinkFromEmailAccessToken`, () => {
    it(`should get GUID Link Parameters`, () => {
      // Arrange
      const getHyperLinkFromEmailAccessTokenSpy = spyOn(
        authService,
        'getHyperLinkFromEmailAccessToken'
      ).and.callThrough();

      // Act
      service.getHyperLinkFromEmailAccessToken('07D948FB-2A5B-43B4-B6AE-8E2BE8DEE950');

      // Assert
      expect(getHyperLinkFromEmailAccessTokenSpy).toHaveBeenCalled();
    });
  });

  describe(`isAFocusRule`, () => {
    it(`should return true for Focus Process Entry (FPRE) rule`, () => {
      // Arrange
      const functionCode = 'FPRE';

      // Act
      const result = service.isAFocusRule(functionCode);

      // Assert
      expect(result).toBeTruthy();
      expect(result).toEqual(FocusDefnType.Process);
    });

    it(`should return true for Focus Process Inquiry (FPRI) rule`, () => {
      // Arrange
      const functionCode = 'FPRI';

      // Act
      const result = service.isAFocusRule(functionCode);

      // Assert
      expect(result).toBeTruthy();
      expect(result).toEqual(FocusDefnType.Process);
    });

    it(`should return true for Focus Encounter Entry (FEE) rule`, () => {
      // Arrange
      const functionCode = 'FEE';

      // Act
      const result = service.isAFocusRule(functionCode);

      // Assert
      expect(result).toBeTruthy();
      expect(result).toEqual(FocusDefnType.Encounter);
    });

    it(`should return true for Focus Patient Entry (FPE) rule`, () => {
      // Arrange
      const functionCode = 'FPE';

      // Act
      const result = service.isAFocusRule(functionCode);

      // Assert
      expect(result).toBeTruthy();
      expect(result).toEqual(FocusDefnType.Patient);
    });

    it(`should return true for Focus Patient Lookup (FCI) rule`, () => {
      // Arrange
      const functionCode = 'FCI';

      // Act
      const result = service.isAFocusRule(functionCode);

      // Assert
      expect(result).toBeTruthy();
      expect(result).toEqual(FocusDefnType.Patient);
    });

    it(`should return false for any other function code (RE)`, () => {
      // Arrange
      const functionCode = 'RE';

      // Act
      const result = service.isAFocusRule(functionCode);

      // Assert
      expect(result).toBeFalsy();
    });

    it(`should return false for a null function code`, () => {
      // Arrange
      const functionCode = null;

      // Act
      const result = service.isAFocusRule(functionCode);

      // Assert
      expect(result).toBeFalsy();
    });
  });
});
