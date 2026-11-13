import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { UntypedFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, NavigationExtras } from '@angular/router';
import { DomSanitizer } from '@angular/platform-browser';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { DeviceDetectorService } from 'ngx-device-detector';
import { ToastrService } from 'ngx-toastr';
import { of, Subject, throwError, BehaviorSubject } from 'rxjs';
import {
  AuthResult,
  AuthService,
  EUMService,
  MidasAppMode,
  UserLoginStatus,
} from 'projects/cm-midas-api';
import { AuthenticationService, LogoutReason } from 'src/cm-services/public-api';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { MfaFlowService } from 'src/cm-services/core/mfa-flow.service';
import { LoginComponent } from './login.component';
import { MidasUser } from 'src/cm-model/public-api';
import * as testData from '../test-data/variables';

describe('LoginComponent', () => {
  let component: LoginComponent;
  let fixture: ComponentFixture<LoginComponent>;
  let onHiddenSubject: Subject<any>;
  let queryParamsSubject: BehaviorSubject<any>;

  const fb = new UntypedFormBuilder();

  const mockUser: MidasUser = testData.midasUser;

  const mockAuthService = {
    Config: {
      DBServerName: 'TestServer',
      DBServerNameSpace: 'TestNS',
      AppVersion: '11.3.0',
      BrandingMarkup: "Some <b>HTML</b> with 'quotes'",
      BrandingImagePath: '/images/brand.png',
    },
    idle: { stop: jasmine.createSpy('stop') },
    clearAppMode: jasmine.createSpy('clearAppMode'),
    isAuthenticated: jasmine.createSpy('isAuthenticated').and.returnValue(false),
    isGuestUser: jasmine.createSpy('isGuestUser').and.returnValue(false),
    logout: jasmine.createSpy('logout'),
    isAppModeFOCUSRDE: jasmine.createSpy('isAppModeFOCUSRDE').and.returnValue(false),
    isAppModeRDE: jasmine.createSpy('isAppModeRDE').and.returnValue(false),
    isAppModeCM: jasmine.createSpy('isAppModeCM').and.returnValue(true),
    getAuthType: jasmine.createSpy('getAuthType').and.returnValue(of('Midas')),
    getCurrentWindowsUserToken: jasmine.createSpy('getCurrentWindowsUserToken').and.returnValue(of('token123')),
    loginWithCurrentWindowsUserToken: jasmine.createSpy('loginWithCurrentWindowsUserToken').and.returnValue(
      of({ Token: 'abc', LoginStatus: 'OK', User: mockUser })
    ),
    setUserToken: jasmine.createSpy('setUserToken'),
    setUser: jasmine.createSpy('setUser'),
    loggedIn: false,
    setIdleParameters: jasmine.createSpy('setIdleParameters'),
    configureKeepAlive: jasmine.createSpy('configureKeepAlive'),
    updateSideBarState: jasmine.createSpy('updateSideBarState'),
    loadUser: jasmine.createSpy('loadUser').and.returnValue(of(mockUser)),
    userLogin: jasmine.createSpy('userLogin').and.returnValue(
      Promise.resolve({ Token: 'abc', LoginStatus: 'OK', User: mockUser } as AuthResult)
    ),
    hasFunctionOrWorklistFunctionSecurity: jasmine.createSpy('hasFunctionOrWorklistFunctionSecurity').and.returnValue(false),
    timedOut: false,
    sessionExpired: false,
    unauthorizedCall: false,
    registerCWUCUser: jasmine.createSpy('registerCWUCUser').and.returnValue(of({ User: mockUser })),
    registerADUser: jasmine.createSpy('registerADUser').and.returnValue(of({ User: mockUser })),
  };

  const mockApiAuthService = {
    getSamlResult: jasmine.createSpy('getSamlResult').and.returnValue(of({ payload: btoa('{}') })),
    validateSSOUser: jasmine.createSpy('validateSSOUser').and.returnValue(of('Valid')),
    getSystemStatus: jasmine.createSpy('getSystemStatus').and.returnValue(of(false)),
  };

  const mockMfaFlowService = {
    run: jasmine.createSpy('run'),
    runRegistration: jasmine.createSpy('runRegistration'),
  };

  const mockCommonPropertiesService = {
    getLoginCPTCopyrightNotice: jasmine.createSpy('getLoginCPTCopyrightNotice').and.returnValue(of('')),
  };

  const mockToastr = {};

  const mockDeviceService = {
    isDesktop: jasmine.createSpy('isDesktop').and.returnValue(true),
  };

  const mockSanitizer = {
    bypassSecurityTrustHtml: jasmine.createSpy('bypassSecurityTrustHtml').and.callFake((v: string) => v),
  };

  const mockSessionStorage = {
    setItem: jasmine.createSpy('setItem'),
    getItem: jasmine.createSpy('getItem'),
    getItemAsString: jasmine.createSpy('getItemAsString').and.returnValue(null),
    removeItem: jasmine.createSpy('removeItem'),
  };

  const mockEumService = {
    validateEUMUser: jasmine.createSpy('validateEUMUser').and.returnValue(of('Valid')),
  };

  let mockRouter: any;
  let mockModalService: any;
  let mockRoute: any;

  function resetAllSpies() {
    Object.values(mockAuthService).forEach((v) => {
      if (jasmine.isSpy(v as any)) (v as jasmine.Spy).calls.reset();
    });
    Object.values(mockApiAuthService).forEach((v) => {
      if (jasmine.isSpy(v as any)) (v as jasmine.Spy).calls.reset();
    });
    mockAuthService.isAuthenticated.and.returnValue(false);
    mockAuthService.isGuestUser.and.returnValue(false);
    mockAuthService.isAppModeRDE.and.returnValue(false);
    mockAuthService.isAppModeFOCUSRDE.and.returnValue(false);
    mockAuthService.isAppModeCM.and.returnValue(true);
    mockAuthService.getAuthType.and.returnValue(of('Midas'));
    mockAuthService.timedOut = false;
    mockAuthService.sessionExpired = false;
    mockAuthService.unauthorizedCall = false;
    mockAuthService.loggedIn = false;
    mockAuthService.userLogin.and.returnValue(
      Promise.resolve({ Token: 'abc', LoginStatus: 'OK', User: mockUser } as AuthResult)
    );
    mockAuthService.loadUser.and.returnValue(of(mockUser));
    mockAuthService.loginWithCurrentWindowsUserToken.and.returnValue(
      of({ Token: 'abc', LoginStatus: 'OK', User: mockUser })
    );
    mockAuthService.registerADUser.and.returnValue(of({ User: mockUser }));
    mockAuthService.registerCWUCUser.and.returnValue(of({ User: mockUser }));
    mockModalService.show.calls.reset();
    mockModalService.getModalsCount.calls.reset();
    mockModalService.hide.calls.reset();
    mockRouter.navigate.calls.reset();
    mockRouter.getCurrentNavigation.calls.reset();
    mockMfaFlowService.run.calls.reset();
    mockMfaFlowService.runRegistration.calls.reset();
    mockSessionStorage.setItem.calls.reset();
    mockSessionStorage.removeItem.calls.reset();
    mockApiAuthService.getSamlResult.calls.reset();
    mockApiAuthService.validateSSOUser.calls.reset();
    mockApiAuthService.validateSSOUser.and.returnValue(of('Valid'));
    mockEumService.validateEUMUser.calls.reset();
    mockEumService.validateEUMUser.and.returnValue(of('Valid'));
    mockApiAuthService.getSystemStatus.and.returnValue(of(false));
  }

  beforeEach(async () => {
    onHiddenSubject = new Subject();
    queryParamsSubject = new BehaviorSubject({});

    mockModalService = {
      show: jasmine.createSpy('show').and.returnValue({
        content: { formclosed: true, formsaved: true, value: 'Continue', formClosed: true, formSaved: true, loginStatus: 'Success', username: 'u', password: 'p' },
        hide: jasmine.createSpy('hide'),
      }),
      onHidden: onHiddenSubject.asObservable(),
      getModalsCount: jasmine.createSpy('getModalsCount').and.returnValue(0),
      hide: jasmine.createSpy('hide'),
    };

    mockRouter = {
      navigate: jasmine.createSpy('navigate'),
      getCurrentNavigation: jasmine.createSpy('getCurrentNavigation').and.returnValue(null),
      events: new Subject().asObservable(),
    };

    mockRoute = {
      snapshot: {
        paramMap: {
          get: jasmine.createSpy('get').and.returnValue(null),
        },
      },
      queryParams: queryParamsSubject.asObservable(),
    };

    await TestBed.configureTestingModule({
      declarations: [LoginComponent],
      imports: [ReactiveFormsModule],
      providers: [

        { provide: UntypedFormBuilder, useValue: fb },
        { provide: AuthenticationService, useValue: mockAuthService },
        { provide: ActivatedRoute, useValue: mockRoute },
        { provide: Router, useValue: mockRouter },
        { provide: ToastrService, useValue: mockToastr },
        { provide: BsModalService, useValue: mockModalService },
        { provide: DeviceDetectorService, useValue: mockDeviceService },
        { provide: CommonPropertiesService, useValue: mockCommonPropertiesService },
        { provide: DomSanitizer, useValue: mockSanitizer },
        { provide: AuthService, useValue: mockApiAuthService },
        { provide: EUMService, useValue: mockEumService },
        { provide: MfaFlowService, useValue: mockMfaFlowService },
        { provide: SessionStorageService, useValue: mockSessionStorage },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(LoginComponent, { set: { template: '' } })
      .compileComponents();

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    resetAllSpies();
  });

  afterEach(() => {
    // Complete the subject to prevent cross-test atob errors from orphaned loginAsSSOUser subscriptions
    queryParamsSubject.next({});
    queryParamsSubject.complete();
    onHiddenSubject.complete();
    fixture.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have default property values', () => {
      expect(component.loginError).toBeFalse();
      expect(component.loginErrorSSO).toBeFalse();
      expect(component.clearscreen).toBeFalse();
      expect(component.returnURL).toBe('/home');
      expect(component.primaryRoute).toBe('');
      expect(component.canChangePrimaryRoute).toBeTrue();
      expect(component.errorMessage).toBe('');
      expect(component.didNothing).toBeFalse();
      expect(component.expanded).toBeFalse();
      expect(component.guestUser).toBeFalse();
      expect(component.notSSOLogin).toBeFalse();
    });

    it('should have symplFooterlinks with contact entry', () => {
      expect(component.symplFooterlinks.length).toBe(1);
      expect(component.symplFooterlinks[0].key).toBe('contact');
    });

    it('should initialize loginForm with username and password controls', () => {
      expect(component.loginForm.controls['username']).toBeTruthy();
      expect(component.loginForm.controls['password']).toBeTruthy();
    });

    it('should stop idle in constructor', () => {
      expect(mockAuthService.idle.stop).toHaveBeenCalled();
    });
  });

  describe('ngOnInit', () => {
    beforeEach(() => {
      spyOn(component, 'loginAsSSOUser');
      spyOn(component, 'processAuthType');
      spyOn(component, 'closeAllModals').and.returnValue(of(true));
    });

    it('should set loggingIn to false and clearscreen to true', () => {
      component.ngOnInit();
      expect(component.loggingIn).toBeFalse();
      expect(component.clearscreen).toBeTrue();
    });

    it('should call loginAsSSOUser and clearAppMode', () => {
      component.ngOnInit();
      expect(component.loginAsSSOUser).toHaveBeenCalled();
      expect(mockAuthService.clearAppMode).toHaveBeenCalled();
    });

    it('should call updateSideBarState', () => {
      component.ngOnInit();
      expect(mockAuthService.updateSideBarState).toHaveBeenCalled();
    });

    it('should navigate to home when authenticated and not guest', () => {
      mockAuthService.isAuthenticated.and.returnValue(true);
      mockAuthService.isGuestUser.and.returnValue(false);
      component.ngOnInit();
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/home']);
    });

    it('should navigate with AccessGUID when present', () => {
      mockAuthService.isAuthenticated.and.returnValue(true);
      mockAuthService.isGuestUser.and.returnValue(false);
      mockRoute.snapshot.paramMap.get.and.callFake((key: string) => {
        if (key === 'AccessGUID') return 'guid123';
        return null;
      });
      component.ngOnInit();
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/home', 'guid123']);
    });

    it('should logout when authenticated as guest user', () => {
      mockAuthService.isAuthenticated.and.returnValue(true);
      mockAuthService.isGuestUser.and.returnValue(true);
      component.ngOnInit();
      expect(mockAuthService.logout).toHaveBeenCalled();
      expect(mockRouter.navigate).not.toHaveBeenCalled();
    });

    it('should call processAuthType after closeAllModals', () => {
      component.ngOnInit();
      expect(component.processAuthType).toHaveBeenCalled();
    });

    it('should not navigate when not authenticated', () => {
      mockAuthService.isAuthenticated.and.returnValue(false);
      component.ngOnInit();
      expect(mockRouter.navigate).not.toHaveBeenCalled();
      expect(mockAuthService.logout).not.toHaveBeenCalled();
    });
  });

  describe('checkSystemStatus (via ngOnInit)', () => {
    beforeEach(() => {
      spyOn(component, 'loginAsSSOUser');
      spyOn(component, 'processAuthType');
      spyOn(component, 'closeAllModals').and.returnValue(of(true));
    });

    it('should proceed with the normal login flow when the namespace is not locked out', () => {
      mockApiAuthService.getSystemStatus.and.returnValue(of(false));
      component.ngOnInit();

      expect(component.systemUnavailable).toBeFalse();
      expect(component.loginAsSSOUser).toHaveBeenCalled();
      expect(mockModalService.show).not.toHaveBeenCalled();
    });

    it('should show the system-unavailable message and skip the rest of the login flow when locked out', () => {
      mockApiAuthService.getSystemStatus.and.returnValue(of(true));
      component.ngOnInit();

      expect(component.systemUnavailable).toBeTrue();
      expect(mockModalService.show).toHaveBeenCalled();
      expect(component.loginAsSSOUser).not.toHaveBeenCalled();
    });

    // OK-click dismissal navigates via window.location.href = 'about:blank' to restrict the user from
    // continuing (see login.component.ts checkSystemStatus()). Cannot be tested here for the same reason
    // as the SSO redirect branch above: window.location is non-configurable in Chrome Headless and any
    // href assignment causes a full page reload disconnecting the Karma runner.

    it('should show the system-unavailable message and skip the rest of the login flow when the status check errors', () => {
      // Matches legacy: SystemInfo.New() swallows a SystemInfoGet transport exception, but the
      // very next line (OKToStart()) dereferences the now-null server object and throws, aborting
      // Main_Load before Login()/frmLogin is ever reached — so a failed check blocks login too.
      mockApiAuthService.getSystemStatus.and.returnValue(throwError(() => new Error('down')));
      component.ngOnInit();

      expect(component.systemUnavailable).toBeTrue();
      expect(mockModalService.show).toHaveBeenCalled();
      expect(component.loginAsSSOUser).not.toHaveBeenCalled();
    });
  });

  describe('loginAsSSOUser', () => {
    it('should do nothing when params is empty', () => {
      queryParamsSubject.next({});
      component.loginAsSSOUser();
      expect(mockApiAuthService.getSamlResult).not.toHaveBeenCalled();
    });

  

    it('should decode token and call processLogin when token is present', () => {
      const authResult = { LoginStatus: 'OK', Token: 'abc', User: mockUser };
      const encoded = btoa(JSON.stringify(authResult));
      mockApiAuthService.getSamlResult.and.returnValue(of({ payload: encoded }));
      const processLoginSpy = spyOn<any>(component, 'processLogin');

      queryParamsSubject.next({ token: encoded });
      component.loginAsSSOUser();

      expect(mockApiAuthService.getSamlResult).toHaveBeenCalledWith(encoded);
      expect(mockAuthService.setUserToken).toHaveBeenCalled();
      expect(processLoginSpy).toHaveBeenCalled();
    });

    it('should convert LoginStatus number to enum when defined', () => {
      const authResult = { LoginStatus: 0, Token: 'abc', User: mockUser };
      const encoded = btoa(JSON.stringify(authResult));
      mockApiAuthService.getSamlResult.and.returnValue(of({ payload: encoded }));
      const processLoginSpy = spyOn<any>(component, 'processLogin');

      queryParamsSubject.next({ token: encoded });
      component.loginAsSSOUser();

      expect(processLoginSpy).toHaveBeenCalled();
    });

    it('should set primaryRoute from redirectURL param', () => {
      queryParamsSubject.next({ redirectURL: '/dashboard' });
      component.loginAsSSOUser();
      expect(component.primaryRoute).toBe('/dashboard');
    });

    it('should default primaryRoute to returnURL when no redirectURL', () => {
      queryParamsSubject.next({ someOtherParam: 'value' });
      component.loginAsSSOUser();
      expect(component.primaryRoute).toBe('/home');
    });

    it('should catch error when getSamlResult throws synchronously', () => {
      // Make getSamlResult throw synchronously (not via Observable) to hit the try/catch
      mockApiAuthService.getSamlResult.and.throwError('SAML error');
      const consoleSpy = spyOn(console, 'error');

      queryParamsSubject.next({ token: 'sometoken' });
      component.loginAsSSOUser();

      expect(consoleSpy).toHaveBeenCalledWith('Error decoding or parsing JSON:', jasmine.any(Error));
    });
  });

  describe('EUM sign-in', () => {
    beforeEach(() => {
      component.loginForm.patchValue({ username: 'testuser', password: 'testpass' });
      component.guestUser = false;
    });

    it('isSsoLike should be true for SSO and EUM only', () => {
      component.authType = 'SSO' as any;
      expect(component.isSsoLike()).toBeTrue();
      component.authType = 'EUM' as any;
      expect(component.isSsoLike()).toBeTrue();
      component.authType = 'CMU' as any;
      expect(component.isSsoLike()).toBeFalse();
    });

    it('should call validateEUMUser (not validateSSOUser) when authType is EUM', () => {
      component.authType = 'EUM' as any;

      component.login();

      expect(mockEumService.validateEUMUser).toHaveBeenCalled();
      expect(mockApiAuthService.validateSSOUser).not.toHaveBeenCalled();
    });

    it('should fall back to password login when validateEUMUser returns Valid', async () => {
      component.authType = 'EUM' as any;
      spyOn<any>(component, 'processLogin');

      component.login();
      await fixture.whenStable();

      expect(component.notSSOLogin).toBeTrue();
      expect(mockSessionStorage.removeItem).toHaveBeenCalledWith('ssoProvider');
      expect(mockAuthService.userLogin).toHaveBeenCalled();
    });

    it('should show an error and not navigate when the response has no url', () => {
      component.authType = 'EUM' as any;
      mockEumService.validateEUMUser.and.returnValue(of('LoginID is Null'));

      component.login();

      expect(component.loginErrorSSO).toBeTrue();
      expect(mockSessionStorage.setItem).not.toHaveBeenCalledWith('signonurl', jasmine.anything());
    });

    it('should display the username error on the password form when Invalid LoginID is returned', () => {
      component.authType = 'EUM' as any;
      component.notSSOLogin = true; // password form is showing
      component.loginForm.patchValue({ username: 'test123', password: 'abc' });
      mockEumService.validateEUMUser.and.returnValue(of('Invalid LoginID'));

      component.login();

      // The TestBed overrides the template with '', so assert on the message the template binds to
      expect(component.loginErrorSSO).toBeTrue();
      expect(component.ssoErrorMessage()).toContain('Your username is incorrect');
    });

    it('should show the organization not set up error when the user domain is not configured', () => {
      component.authType = 'EUM' as any;
      mockEumService.validateEUMUser.and.returnValue(of('User domain is not configured'));

      component.login();

      expect(component.orgErrorMessage).toBe(
        'Your organization/user is not set up for this application. Contact your System Administrator.'
      );
      expect(component.loginErrorSSO).toBeFalse();
      expect(mockSessionStorage.setItem).not.toHaveBeenCalledWith('signonurl', jasmine.anything());
    });

    it('should show the no access error when the product is not configured for the tenant', () => {
      component.authType = 'EUM' as any;
      mockEumService.validateEUMUser.and.returnValue(of('Product is not configured'));

      component.login();

      expect(component.orgErrorMessage).toBe(
        'Your organization/user does not have access to this application. Contact your System Administrator.'
      );
      expect(component.loginErrorSSO).toBeFalse();
      expect(mockSessionStorage.setItem).not.toHaveBeenCalledWith('signonurl', jasmine.anything());
    });

    it('should clear the organization error on the next sign-in attempt', () => {
      component.authType = 'EUM' as any;
      component.orgErrorMessage = 'previous error';
      mockEumService.validateEUMUser.and.returnValue(of('LoginID is Null'));

      component.login();

      expect(component.orgErrorMessage).toBeNull();
    });

    it('should show a generic sign-in error and not navigate when validateEUMUser fails', () => {
      component.authType = 'EUM' as any;
      mockEumService.validateEUMUser.and.returnValue(throwError(() => ({ status: 400 })));

      component.login();

      expect(component.ssoSignInError).toBeTrue();
      expect(mockSessionStorage.setItem).not.toHaveBeenCalledWith('signonurl', jasmine.anything());
    });

    it('should show a generic sign-in error when the API returns ssoError', () => {
      queryParamsSubject.next({ ssoError: 'invalid_user' });
      component.loginAsSSOUser();

      expect(component.ssoSignInError).toBeTrue();
      expect(mockSessionStorage.removeItem).toHaveBeenCalledWith('ssoProvider');
    });

    it('should accept a token-only return (no NameID) for EUM users', () => {
      const authResult = { LoginStatus: 'OK', Token: 'abc', User: mockUser };
      const encoded = btoa(JSON.stringify(authResult));
      mockApiAuthService.getSamlResult.and.returnValue(of({ payload: encoded }));
      mockSessionStorage.getItemAsString.and.returnValue('eum');
      const processLoginSpy = spyOn<any>(component, 'processLogin');

      queryParamsSubject.next({ token: encoded });
      component.loginAsSSOUser();

      expect(mockSessionStorage.setItem).toHaveBeenCalledWith('userType', 'ssouser');
      expect(mockSessionStorage.setItem).not.toHaveBeenCalledWith('NameID', jasmine.anything());
      expect(processLoginSpy).toHaveBeenCalled();
      mockSessionStorage.getItemAsString.and.returnValue(null);
    });
  });

  describe('disableSSOLogin', () => {
    it('should return false when authType is not SSO', () => {
      component.authType = 'Midas' as any;
      expect(component.disableSSOLogin()).toBeFalse();
    });

    it('should return true when authType is SSO and no username and notSSOLogin is false', () => {
      component.authType = 'SSO' as any;
      component.notSSOLogin = false;
      component.loginForm.patchValue({ username: null });
      expect(component.disableSSOLogin()).toBeTrue();
    });

    it('should return false when authType is SSO and username has value', () => {
      component.authType = 'SSO' as any;
      component.notSSOLogin = false;
      component.loginForm.patchValue({ username: 'testuser' });
      expect(component.disableSSOLogin()).toBeFalse();
    });

    it('should return false when authType is SSO and notSSOLogin is true', () => {
      component.authType = 'SSO' as any;
      component.notSSOLogin = true;
      component.loginForm.patchValue({ username: null });
      expect(component.disableSSOLogin()).toBeFalse();
    });
  });

  describe('ngOnDestroy', () => {
    it('should hide bsModalRef when it exists', () => {
      const hideSpy = jasmine.createSpy('hide');
      component.bsModalRef = { hide: hideSpy } as any;
      component.messageRef = null;
      component.closeModalReference = null;
      component.ngOnDestroy();
      expect(hideSpy).toHaveBeenCalled();
    });

    it('should hide messageRef when it exists', () => {
      const hideSpy = jasmine.createSpy('hide');
      component.bsModalRef = null;
      component.messageRef = { hide: hideSpy } as any;
      component.closeModalReference = null;
      component.ngOnDestroy();
      expect(hideSpy).toHaveBeenCalled();
    });

    it('should unsubscribe closeModalReference when it exists', () => {
      const unsubSpy = jasmine.createSpy('unsubscribe');
      component.bsModalRef = null;
      component.messageRef = null;
      component.closeModalReference = { unsubscribe: unsubSpy } as any;
      component.ngOnDestroy();
      expect(unsubSpy).toHaveBeenCalled();
    });

    it('should not throw when all refs are null', () => {
      component.bsModalRef = null;
      component.messageRef = null;
      component.closeModalReference = null;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });

  describe('footerLinkClicked', () => {
    it('should open symplr contact support URL for "contact" detail', () => {
      const openSpy = spyOn(window, 'open');
      component.footerLinkClicked({ detail: 'contact' });
      expect(openSpy).toHaveBeenCalledWith('http://www.symplr.com/customer-support', '_blank');
    });

    it('should open base symplr URL for non-contact detail', () => {
      const openSpy = spyOn(window, 'open');
      component.footerLinkClicked({ detail: 'other' });
      expect(openSpy).toHaveBeenCalledWith('http://www.symplr.com', '_blank');
    });
  });

  describe('processAuthType', () => {
    it('should call getAuthType and subscribe', () => {
      component.processAuthType();
      expect(mockAuthService.getAuthType).toHaveBeenCalled();
    });

    it('should set clearscreen to false on error', () => {
      mockAuthService.getAuthType.and.returnValue(throwError('error'));
      component.clearscreen = true;
      component.processAuthType();
      expect(component.clearscreen).toBeFalse();
    });
  });

  describe('authWithCurrentWindowsUserToken (via processAuthType)', () => {
    it('should set clearscreen to false for non-AD/CWUC auth types', () => {
      mockAuthService.getAuthType.and.returnValue(of('Midas'));
      component.clearscreen = true;
      component.processAuthType();
      expect(component.clearscreen).toBeFalse();
    });

    it('should not attempt CWUC login when isAppModeFOCUSRDE', () => {
      mockAuthService.getAuthType.and.returnValue(of('CWUC'));
      mockAuthService.isAppModeFOCUSRDE.and.returnValue(true);
      component.processAuthType();
      expect(mockAuthService.getCurrentWindowsUserToken).not.toHaveBeenCalled();
      expect(component.clearscreen).toBeFalse();
    });

    it('should not attempt CWUC auto-login when isAppModeRDE', () => {
      mockAuthService.getAuthType.and.returnValue(of('CWUC'));
      mockAuthService.isAppModeRDE.and.returnValue(true);
      component.processAuthType();
      expect(mockAuthService.getCurrentWindowsUserToken).not.toHaveBeenCalled();
    });

    it('should not attempt CWUC auto-login when timedOut', () => {
      mockAuthService.getAuthType.and.returnValue(of('CWUC'));
      mockAuthService.timedOut = true;
      component.processAuthType();
      expect(mockAuthService.getCurrentWindowsUserToken).not.toHaveBeenCalled();
    });

    it('should not attempt CWUC auto-login when unauthorizedCall', () => {
      mockAuthService.getAuthType.and.returnValue(of('CWUC'));
      mockAuthService.unauthorizedCall = true;
      component.processAuthType();
      expect(mockAuthService.getCurrentWindowsUserToken).not.toHaveBeenCalled();
    });

    it('should attempt CWUC login when all conditions are met', () => {
      mockAuthService.getAuthType.and.returnValue(of('CWUC'));
      mockAuthService.isAppModeFOCUSRDE.and.returnValue(false);
      mockAuthService.isAppModeRDE.and.returnValue(false);
      mockAuthService.timedOut = false;
      mockAuthService.unauthorizedCall = false;
      // extras?.state?.reason is undefined => reason is undefined => condition met
      component.processAuthType();
      expect(mockAuthService.getCurrentWindowsUserToken).toHaveBeenCalled();
    });

    it('should call loginWithCurrentWindowsUserToken when token is returned', () => {
      mockAuthService.getAuthType.and.returnValue(of('CWUC'));
      mockAuthService.getCurrentWindowsUserToken.and.returnValue(of('mytoken'));
      component.processAuthType();
      expect(mockAuthService.loginWithCurrentWindowsUserToken).toHaveBeenCalledWith('mytoken');
    });

    it('should set clearscreen to false when userToken is empty', () => {
      mockAuthService.getAuthType.and.returnValue(of('CWUC'));
      mockAuthService.getCurrentWindowsUserToken.and.returnValue(of(''));
      component.clearscreen = true;
      component.processAuthType();
      expect(mockAuthService.loginWithCurrentWindowsUserToken).not.toHaveBeenCalled();
    });

    it('should handle AD auth type the same as CWUC (without CWUC-specific conditions)', () => {
      mockAuthService.getAuthType.and.returnValue(of('AD'));
      mockAuthService.isAppModeFOCUSRDE.and.returnValue(false);
      component.processAuthType();
      // AD doesn't enter the CWUC inner if block, so goes to clearscreen = false
      expect(component.clearscreen).toBeFalse();
    });

    it('should handle loginWithCurrentWindowsUserToken error', () => {
      mockAuthService.getAuthType.and.returnValue(of('CWUC'));
      mockAuthService.getCurrentWindowsUserToken.and.returnValue(of('mytoken'));
      mockAuthService.loginWithCurrentWindowsUserToken.and.returnValue(throwError({ message: 'fail' }));
      const consoleSpy = spyOn(console, 'error');

      component.processAuthType();

      expect(consoleSpy).toHaveBeenCalled();
    });
  });

  describe('actionsAfterloginWithCurrentWindowsUserToken (via processAuthType)', () => {
    it('should setUserToken when result has Token', () => {
      mockAuthService.getAuthType.and.returnValue(of('CWUC'));
      mockAuthService.getCurrentWindowsUserToken.and.returnValue(of('mytoken'));
      mockAuthService.loginWithCurrentWindowsUserToken.and.returnValue(
        of({ Token: 'tok', LoginStatus: 'OK', User: mockUser })
      );
      spyOn<any>(component, 'processLogin');

      component.processAuthType();

      expect(mockAuthService.setUserToken).toHaveBeenCalled();
    });

    it('should store winUserToken when LoginStatus is NoMatch', () => {
      mockAuthService.getAuthType.and.returnValue(of('CWUC'));
      mockAuthService.getCurrentWindowsUserToken.and.returnValue(of('mytoken'));
      mockAuthService.loginWithCurrentWindowsUserToken.and.returnValue(
        of({ Token: '', LoginStatus: UserLoginStatus.NoMatch, User: null })
      );
      spyOn<any>(component, 'openLinkMidasAccount');

      component.processAuthType();

      // The private winUserToken is set; we can verify via openLinkMidasAccount being called
      expect(component['openLinkMidasAccount']).toHaveBeenCalled();
    });
  });

  describe('login', () => {
    beforeEach(() => {
      component.loginForm.patchValue({ username: 'testuser', password: 'testpass' });
    });

    it('should login with password when guestUser is true', async () => {
      component.guestUser = true;
      component.authType = 'SSO' as any;
      spyOn<any>(component, 'processLogin');

      component.login();
      await fixture.whenStable();

      expect(mockAuthService.userLogin).toHaveBeenCalledWith('testuser', 'testpass', MidasAppMode.CM, false);
      expect(component.guestUser).toBeFalse();
      expect(component.loggingIn).toBeFalse();
    });

    it('should login with password when authType is not SSO', async () => {
      component.guestUser = false;
      component.authType = 'Midas' as any;
      spyOn<any>(component, 'processLogin');

      component.login();
      await fixture.whenStable();

      expect(mockAuthService.userLogin).toHaveBeenCalled();
    });

    it('should validate SSO user when authType is SSO and not guestUser', () => {
      component.guestUser = false;
      component.authType = 'SSO' as any;

      component.login();

      expect(mockApiAuthService.validateSSOUser).toHaveBeenCalled();
    });

    it('should set notSSOLogin and login with password when SSO validation returns Valid', async () => {
      component.guestUser = false;
      component.authType = 'SSO' as any;
      mockApiAuthService.validateSSOUser.and.returnValue(of('Valid'));
      spyOn<any>(component, 'processLogin');

      component.login();
      await fixture.whenStable();

      expect(component.notSSOLogin).toBeTrue();
      expect(mockSessionStorage.setItem).toHaveBeenCalledWith('userType', 'cmuser');
      expect(mockAuthService.userLogin).toHaveBeenCalled();
    });

    it('should set notSSOLogin when SSO validation returns "SSO is not Configured"', async () => {
      component.guestUser = false;
      component.authType = 'SSO' as any;
      mockApiAuthService.validateSSOUser.and.returnValue(of('SSO is not Configured'));
      spyOn<any>(component, 'processLogin');

      component.login();
      await fixture.whenStable();

      expect(component.notSSOLogin).toBeTrue();
    });

    it('should not login when SSO valid but no password', () => {
      component.guestUser = false;
      component.authType = 'SSO' as any;
      component.loginForm.patchValue({ password: null });
      mockApiAuthService.validateSSOUser.and.returnValue(of('Valid'));

      component.login();

      expect(mockAuthService.userLogin).not.toHaveBeenCalled();
    });

    // SSO redirect else branch (localStorage isCMLogin/isRDELogin, sessionStorage signonurl,
    // window.location.href) cannot be tested: window.location is non-configurable in Chrome
    // Headless and any href assignment causes a full page reload disconnecting the Karma runner.

    it('should not call validateSSOUser when SSO and no username', () => {
      component.guestUser = false;
      component.authType = 'SSO' as any;
      component.loginForm.patchValue({ username: null });

      component.login();

      expect(mockApiAuthService.validateSSOUser).not.toHaveBeenCalled();
    });

    it('should clear a stale password error when a new SSO attempt fails', () => {
      component.guestUser = false;
      component.authType = 'SSO' as any;
      component.loginError = true;
      mockApiAuthService.validateSSOUser.and.returnValue(throwError(() => ({ status: 400 })));

      component.login();

      expect(component.loginError).toBeFalse();
      expect(component.ssoSignInError).toBeTrue();
    });

    it('should clear stale SSO errors when a password login starts', async () => {
      component.guestUser = false;
      component.authType = 'Midas' as any;
      component.ssoSignInError = true;
      component.loginErrorSSO = true;
      component.orgErrorMessage = 'previous error';
      spyOn<any>(component, 'processLogin');

      component.login();
      await fixture.whenStable();

      expect(component.ssoSignInError).toBeFalse();
      expect(component.loginErrorSSO).toBeFalse();
      expect(component.orgErrorMessage).toBeNull();
      expect(component.ssoErrorMessage()).toBeNull();
    });
  });

  describe('loginAsGuest', () => {
    it('should set guestUser true and remove NameID from session storage', () => {
      const loginSpy = spyOn(component, 'login');
      mockAuthService.isAppModeRDE.and.returnValue(false);

      component.loginAsGuest();

      expect(component.guestUser).toBeTrue();
      expect(mockSessionStorage.removeItem).toHaveBeenCalledWith('NameID');
    });

    it('should call login with RDE mode when isAppModeRDE', () => {
      const loginSpy = spyOn(component, 'login');
      mockAuthService.isAppModeRDE.and.returnValue(true);

      component.loginAsGuest();

      expect(loginSpy).toHaveBeenCalledWith(MidasAppMode.RDE);
    });

    it('should call login with FOCUSRDE mode when not isAppModeRDE', () => {
      const loginSpy = spyOn(component, 'login');
      mockAuthService.isAppModeRDE.and.returnValue(false);

      component.loginAsGuest();

      expect(loginSpy).toHaveBeenCalledWith(MidasAppMode.FOCUSRDE);
    });
  });

  describe('processLogin (via login)', () => {
    beforeEach(() => {
      component.loginForm.patchValue({ username: 'user', password: 'pass' });
      component.guestUser = true; // shortcut to go through direct password login
    });

    it('should handle OK status - loadAuthenticatedUser', async () => {
      mockAuthService.userLogin.and.returnValue(
        Promise.resolve({ LoginStatus: 'OK', User: mockUser, Token: 'abc' } as AuthResult)
      );
      component.login();
      await fixture.whenStable();

      expect(component.loginError).toBeFalse();
      expect(mockAuthService.setUser).toHaveBeenCalledWith(mockUser);
      expect(mockAuthService.loggedIn).toBeTrue();
    });

    it('should handle SystemUnavailable flag - open error message', async () => {
      mockAuthService.userLogin.and.returnValue(
        Promise.resolve({ LoginStatus: 'OK', SystemUnavailable: true, User: null, Token: '' } as AuthResult)
      );
      component.login();
      await fixture.whenStable();

      expect(component.loginStatus).toBe('Failed');
      expect(component.loginError).toBeFalse();
      expect(mockModalService.show).toHaveBeenCalled();
    });

    // OK-click dismissal navigates via window.location.href = 'about:blank' (see login.component.ts
    // processLogin()). Untestable here for the same window.location reason noted in the
    // checkSystemStatus describe block above.

    it('should handle Failed status', async () => {
      mockAuthService.userLogin.and.returnValue(
        Promise.resolve({ LoginStatus: 'Failed', User: null, Token: '' } as AuthResult)
      );
      component.login();
      await fixture.whenStable();

      expect(component.loginStatus).toBe('Failed');
      expect(component.loginError).toBeTrue();
    });

    it('should handle LockedOut status - open error message', async () => {
      mockAuthService.userLogin.and.returnValue(
        Promise.resolve({ LoginStatus: 'LockedOut', User: null, Token: '' } as AuthResult)
      );
      component.login();
      await fixture.whenStable();

      expect(component.loginError).toBeFalse();
      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should handle ExpiredOKToLogin with GraceLoginsRemaining = 1', async () => {
      const user = { ...mockUser, GraceLoginsRemaining: 1 };
      mockAuthService.userLogin.and.returnValue(
        Promise.resolve({ LoginStatus: 'ExpiredOKToLogin', User: user, Token: '' } as AuthResult)
      );
      component.login();
      await fixture.whenStable();

      expect(mockAuthService.setUser).toHaveBeenCalledWith(user);
      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should handle ExpiredOKToLogin with GraceLoginsRemaining > 1', async () => {
      const user = { ...mockUser, GraceLoginsRemaining: 3 };
      mockAuthService.userLogin.and.returnValue(
        Promise.resolve({ LoginStatus: 'ExpiredOKToLogin', User: user, Token: '' } as AuthResult)
      );
      component.login();
      await fixture.whenStable();

      expect(mockAuthService.setUser).toHaveBeenCalledWith(user);
      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should handle ExpiredMustChangePassword status', async () => {
      mockAuthService.userLogin.and.returnValue(
        Promise.resolve({ LoginStatus: 'ExpiredMustChangePassword', User: null, Token: '' } as AuthResult)
      );
      component.login();
      await fixture.whenStable();

      expect(component.loginStatus).toBe('Failed');
      expect(component.loginError).toBeFalse();
      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should handle NoMatch status - open link midas account', async () => {
      mockAuthService.userLogin.and.returnValue(
        Promise.resolve({ LoginStatus: UserLoginStatus.NoMatch, User: null, Token: '' } as AuthResult)
      );
      component.login();
      await fixture.whenStable();

      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should handle default/unknown status', async () => {
      mockAuthService.userLogin.and.returnValue(
        Promise.resolve({ LoginStatus: 'SomethingElse', User: null, Token: '' } as unknown as AuthResult)
      );
      component.login();
      await fixture.whenStable();

      expect(component.loginStatus).toBe('Other');
      expect(component.loginError).toBeTrue();
    });
  });

  describe('processLogin - MFA statuses (via login)', () => {
    const flows = [
      { status: 'ProceedToMFAForNonSSO', method: 'run' },
      { status: 'ProceedToMFARegistrationForNonSSO', method: 'runRegistration' },
    ] as const;

    flows.forEach(({ status, method }) => {
      describe(status, () => {
        let mfaResult$: Subject<AuthResult | null>;
        const loginResult = { LoginStatus: status, User: null, Token: '' } as unknown as AuthResult;

        const startFlow = async (): Promise<void> => {
          mockAuthService.userLogin.and.returnValue(Promise.resolve(loginResult));
          component.login();
          await fixture.whenStable();
        };

        beforeEach(() => {
          mfaResult$ = new Subject<AuthResult | null>();
          mockMfaFlowService[method].and.returnValue(mfaResult$.asObservable());
          component.loginForm.patchValue({ username: 'user', password: 'pass' });
          component.guestUser = true;
          spyOn<any>(component, 'loadAuthenticatedUser');
        });

        it('should start the MFA flow and hide the login page while it is open', async () => {
          await startFlow();
          expect(mockMfaFlowService[method]).toHaveBeenCalledTimes(1);
          expect(mockMfaFlowService[method].calls.mostRecent().args[0]).toBe(loginResult);
          expect(component.loginError).toBeFalse();
          expect(component.mfaModalOpen).toBeTrue();
        });

        it('should show the login page again once the flow completes', async () => {
          await startFlow();
          mfaResult$.complete();
          expect(component.mfaModalOpen).toBeFalse();
        });

        it('should do nothing further when the flow is cancelled (null result)', async () => {
          await startFlow();
          mfaResult$.next(null);
          expect((component as any).loadAuthenticatedUser).not.toHaveBeenCalled();
          expect(mockAuthService.setUser).not.toHaveBeenCalled();
          expect(mockModalService.show).not.toHaveBeenCalled();
        });

        it('should load the authenticated user when MFA login is OK', async () => {
          await startFlow();
          mfaResult$.next({ LoginStatusMFA: UserLoginStatus.OK, User: mockUser } as AuthResult);
          expect((component as any).loadAuthenticatedUser).toHaveBeenCalledWith(mockUser);
        });

        it('should warn that the password is about to expire (one grace login left)', async () => {
          const user = { ...mockUser, GraceLoginsRemaining: 1 };
          await startFlow();
          mfaResult$.next({ LoginStatusMFA: UserLoginStatus.ExpiredOKToLogin, User: user } as AuthResult);
          expect(mockAuthService.setUser).toHaveBeenCalledWith(user);
          expect(mockModalService.show).toHaveBeenCalled();
          expect(JSON.stringify(mockModalService.show.calls.mostRecent().args[1])).toContain('one more time');
        });

        it('should warn that the password is about to expire (several grace logins left)', async () => {
          const user = { ...mockUser, GraceLoginsRemaining: 3 };
          await startFlow();
          mfaResult$.next({ LoginStatusMFA: UserLoginStatus.ExpiredOKToLogin, User: user } as AuthResult);
          expect(mockAuthService.setUser).toHaveBeenCalledWith(user);
          expect(JSON.stringify(mockModalService.show.calls.mostRecent().args[1])).toContain('3 more times');
        });

        it('should ask the user to change an expired password', async () => {
          await startFlow();
          mfaResult$.next({ LoginStatusMFA: UserLoginStatus.ExpiredMustChangePassword, User: mockUser } as AuthResult);
          expect(mockAuthService.setUser).toHaveBeenCalledWith(mockUser);
          expect(component.loginStatus).toBe('Failed');
          expect(component.loginError).toBeFalse();
          expect(mockModalService.show).toHaveBeenCalled();
        });

        it('should ignore any other MFA login status', async () => {
          await startFlow();
          mfaResult$.next({ LoginStatusMFA: UserLoginStatus.Failed, User: null } as AuthResult);
          expect((component as any).loadAuthenticatedUser).not.toHaveBeenCalled();
          expect(mockAuthService.setUser).not.toHaveBeenCalled();
          expect(mockModalService.show).not.toHaveBeenCalled();
        });
      });
    });

    it('should pass the typed username to the registration flow', async () => {
      const mfaResult$ = new Subject<AuthResult | null>();
      mockMfaFlowService.runRegistration.and.returnValue(mfaResult$.asObservable());
      component.loginForm.patchValue({ username: 'user', password: 'pass' });
      component.guestUser = true;
      mockAuthService.userLogin.and.returnValue(
        Promise.resolve({ LoginStatus: 'ProceedToMFARegistrationForNonSSO' } as unknown as AuthResult)
      );
      component.login();
      await fixture.whenStable();
      expect(mockMfaFlowService.runRegistration.calls.mostRecent().args[1]).toBe('user');
    });

    it('should pass an empty username to the registration flow when none is entered', async () => {
      const mfaResult$ = new Subject<AuthResult | null>();
      mockMfaFlowService.runRegistration.and.returnValue(mfaResult$.asObservable());
      mockAuthService.userLogin.and.returnValue(
        Promise.resolve({ LoginStatus: 'ProceedToMFARegistrationForNonSSO' } as unknown as AuthResult)
      );
      (component as any).processLogin({ LoginStatus: 'ProceedToMFARegistrationForNonSSO' } as unknown as AuthResult);
      expect(mockMfaFlowService.runRegistration.calls.mostRecent().args[1]).toBe('');
    });
  });

  describe('resetPassword', () => {
    it('should show SubmitusernameComponent modal', () => {
      component.resetPassword();
      expect(mockModalService.show).toHaveBeenCalled();
      expect(component.messageRef).toBeTruthy();
    });
  });

  describe('openMessage (via processLogin)', () => {
    beforeEach(() => {
      component.loginForm.patchValue({ username: 'user', password: 'pass' });
      component.guestUser = true;
    });

    it('should block Escape and backdrop dismissal of the password-expiry prompt', async () => {
      mockAuthService.userLogin.and.returnValue(
        Promise.resolve({
          LoginStatus: 'ExpiredOKToLogin',
          User: { ...mockUser, GraceLoginsRemaining: 3 },
          Token: '',
        } as AuthResult)
      );
      mockModalService.show.and.returnValue({ content: {}, hide: jasmine.createSpy('hide') });

      component.login();
      await fixture.whenStable();

      const options = mockModalService.show.calls.mostRecent().args[1];
      expect(options.keyboard).toBeFalse();
      expect(options.ignoreBackdropClick).toBeTrue();
    });

    it('should still allow Escape dismissal of the expired-password prompt, which has a Cancel button', async () => {
      mockAuthService.userLogin.and.returnValue(
        Promise.resolve({ LoginStatus: 'ExpiredMustChangePassword', User: null, Token: '' } as AuthResult)
      );
      mockModalService.show.and.returnValue({ content: {}, hide: jasmine.createSpy('hide') });

      component.login();
      await fixture.whenStable();

      expect(mockModalService.show.calls.mostRecent().args[1].keyboard).toBeTrue();
    });

    it('should call loadUser when Continue value is selected', async () => {
      mockAuthService.userLogin.and.returnValue(
        Promise.resolve({
          LoginStatus: 'ExpiredOKToLogin',
          User: { ...mockUser, GraceLoginsRemaining: 3 },
          Token: '',
        } as AuthResult)
      );
      mockModalService.show.and.returnValue({
        content: { formclosed: true, formsaved: true, value: 'Continue' },
        hide: jasmine.createSpy('hide'),
      });

      component.login();
      await fixture.whenStable();
      onHiddenSubject.next({});

      expect(mockAuthService.loadUser).toHaveBeenCalled();
    });

    it('should open change password modal when chpw value is selected', async () => {
      mockAuthService.userLogin.and.returnValue(
        Promise.resolve({ LoginStatus: 'ExpiredMustChangePassword', User: null, Token: '' } as AuthResult)
      );
      mockModalService.show.and.returnValue({
        content: { formclosed: true, formsaved: true, value: 'chpw' },
        hide: jasmine.createSpy('hide'),
      });

      component.login();
      await fixture.whenStable();

      // First show is for the message, now trigger onHidden for change password
      mockModalService.show.calls.reset();
      mockModalService.show.and.returnValue({
        content: { formClosed: true, formSaved: true },
        hide: jasmine.createSpy('hide'),
      });
      onHiddenSubject.next({});

      // Second show is the change password modal
      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should open change password modal when chpwok value is selected', async () => {
      mockAuthService.userLogin.and.returnValue(
        Promise.resolve({
          LoginStatus: 'ExpiredOKToLogin',
          User: { ...mockUser, GraceLoginsRemaining: 1 },
          Token: '',
        } as AuthResult)
      );
      mockModalService.show.and.returnValue({
        content: { formclosed: true, formsaved: true, value: 'chpwok' },
        hide: jasmine.createSpy('hide'),
      });

      component.login();
      await fixture.whenStable();

      mockModalService.show.calls.reset();
      mockModalService.show.and.returnValue({
        content: { formClosed: true, formSaved: true },
        hide: jasmine.createSpy('hide'),
      });
      onHiddenSubject.next({});

      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should not call handleMessageAction when formclosed is false', async () => {
      mockAuthService.userLogin.and.returnValue(
        Promise.resolve({ LoginStatus: 'LockedOut', User: null, Token: '' } as AuthResult)
      );
      mockModalService.show.and.returnValue({
        content: { formclosed: false, formsaved: false, value: '' },
        hide: jasmine.createSpy('hide'),
      });

      component.login();
      await fixture.whenStable();
      onHiddenSubject.next({});

      expect(mockAuthService.loadUser).not.toHaveBeenCalled();
    });

    it('should not take action when formsaved is false', async () => {
      mockAuthService.userLogin.and.returnValue(
        Promise.resolve({ LoginStatus: 'LockedOut', User: null, Token: '' } as AuthResult)
      );
      mockModalService.show.and.returnValue({
        content: { formclosed: true, formsaved: false, value: 'Continue' },
        hide: jasmine.createSpy('hide'),
      });

      component.login();
      await fixture.whenStable();
      onHiddenSubject.next({});

      expect(mockAuthService.loadUser).not.toHaveBeenCalled();
    });
  });

  describe('openChangePassword (via message action)', () => {
    it('should call loadUser when method is chpwok after change password modal closes', async () => {
      // Trigger ExpiredOKToLogin -> chpwok -> openChangePassword
      mockAuthService.userLogin.and.returnValue(
        Promise.resolve({
          LoginStatus: 'ExpiredOKToLogin',
          User: { ...mockUser, GraceLoginsRemaining: 1 },
          Token: '',
        } as AuthResult)
      );
      component.loginForm.patchValue({ username: 'user', password: 'pass' });
      component.guestUser = true;

      // First modal (message) returns chpwok
      mockModalService.show.and.returnValue({
        content: { formclosed: true, formsaved: true, value: 'chpwok' },
        hide: jasmine.createSpy('hide'),
      });

      component.login();
      await fixture.whenStable();

      // Second modal (change password) - setup before triggering onHidden
      const changePasswordModal = {
        content: { formClosed: true, formSaved: true },
        hide: jasmine.createSpy('hide'),
      };
      mockModalService.show.and.returnValue(changePasswordModal);
      mockAuthService.loadUser.calls.reset();

      // Trigger message modal close -> opens change password
      onHiddenSubject.next({});

      // Trigger change password modal close
      onHiddenSubject.next({});

      expect(mockAuthService.loadUser).toHaveBeenCalled();
    });

    it('should call loadUser when method is chpw and formSaved is true', async () => {
      mockAuthService.userLogin.and.returnValue(
        Promise.resolve({ LoginStatus: 'ExpiredMustChangePassword', User: null, Token: '' } as AuthResult)
      );
      component.loginForm.patchValue({ username: 'user', password: 'pass' });
      component.guestUser = true;

      mockModalService.show.and.returnValue({
        content: { formclosed: true, formsaved: true, value: 'chpw' },
        hide: jasmine.createSpy('hide'),
      });

      component.login();
      await fixture.whenStable();

      const changePasswordModal = {
        content: { formClosed: true, formSaved: true },
        hide: jasmine.createSpy('hide'),
      };
      mockModalService.show.and.returnValue(changePasswordModal);
      mockAuthService.loadUser.calls.reset();

      onHiddenSubject.next({});
      onHiddenSubject.next({});

      expect(mockAuthService.loadUser).toHaveBeenCalled();
    });

    it('should NOT call loadUser when method is chpw and formSaved is false', async () => {
      mockAuthService.userLogin.and.returnValue(
        Promise.resolve({ LoginStatus: 'ExpiredMustChangePassword', User: null, Token: '' } as AuthResult)
      );
      component.loginForm.patchValue({ username: 'user', password: 'pass' });
      component.guestUser = true;

      mockModalService.show.and.returnValue({
        content: { formclosed: true, formsaved: true, value: 'chpw' },
        hide: jasmine.createSpy('hide'),
      });

      component.login();
      await fixture.whenStable();

      const changePasswordModal = {
        content: { formClosed: true, formSaved: false },
        hide: jasmine.createSpy('hide'),
      };
      mockModalService.show.and.returnValue(changePasswordModal);
      mockAuthService.loadUser.calls.reset();

      onHiddenSubject.next({});
      onHiddenSubject.next({});

      expect(mockAuthService.loadUser).not.toHaveBeenCalled();
    });
  });

  describe('loadAuthenticatedUser (via processLogin OK)', () => {
    beforeEach(() => {
      component.loginForm.patchValue({ username: 'user', password: 'pass' });
      component.guestUser = true;
    });

    it('should set user, loggedIn, idle params, keepalive, and sidebar', async () => {
      mockAuthService.userLogin.and.returnValue(
        Promise.resolve({ LoginStatus: 'OK', User: mockUser, Token: 'abc' } as AuthResult)
      );
      component.login();
      await fixture.whenStable();

      expect(mockAuthService.setUser).toHaveBeenCalledWith(mockUser);
      expect(mockAuthService.loggedIn).toBeTrue();
      expect(mockAuthService.setIdleParameters).toHaveBeenCalled();
      expect(mockAuthService.configureKeepAlive).toHaveBeenCalled();
      expect(mockAuthService.updateSideBarState).toHaveBeenCalled();
    });

    it('should navigate with AccessGUID when present', async () => {
      mockRoute.snapshot.paramMap.get.and.callFake((key: string) => {
        if (key === 'AccessGUID') return 'myguid';
        return null;
      });
      mockAuthService.userLogin.and.returnValue(
        Promise.resolve({ LoginStatus: 'OK', User: mockUser, Token: 'abc' } as AuthResult)
      );
      component.login();
      await fixture.whenStable();

      expect(mockRouter.navigate).toHaveBeenCalledWith(['/home', 'myguid']);
    });

    it('should navigate to /worklist when WorklistStartup and security match', async () => {
      const userWithWorklist = {
        ...mockUser,
        Preferences: { ...mockUser.Preferences, WorklistStartup: true },
      };
      mockAuthService.userLogin.and.returnValue(
        Promise.resolve({ LoginStatus: 'OK', User: userWithWorklist, Token: 'abc' } as AuthResult)
      );
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      component.primaryRoute = '/home';
      component.canChangePrimaryRoute = true;
      component.authType = 'Midas' as any;

      component.login();
      await fixture.whenStable();

      expect(mockRouter.navigate).toHaveBeenCalledWith(['/worklist']);
    });

    it('should not change primaryRoute when canChangePrimaryRoute is false', async () => {
      mockAuthService.userLogin.and.returnValue(
        Promise.resolve({ LoginStatus: 'OK', User: mockUser, Token: 'abc' } as AuthResult)
      );
      component.canChangePrimaryRoute = false;

      component.login();
      await fixture.whenStable();

      expect(mockRouter.navigate).toHaveBeenCalled();
    });

    it('should not change primaryRoute when authType is SSO', async () => {
      mockAuthService.userLogin.and.returnValue(
        Promise.resolve({ LoginStatus: 'OK', User: mockUser, Token: 'abc' } as AuthResult)
      );
      component.authType = 'SSO' as any;
      component.canChangePrimaryRoute = true;

      component.login();
      await fixture.whenStable();

      // primaryRoute should stay unchanged
      expect(mockRouter.navigate).toHaveBeenCalled();
    });

    it('should use returnUrl from query params when provided', async () => {
      queryParamsSubject.next({ returnUrl: '/custom-route' });
      mockAuthService.userLogin.and.returnValue(
        Promise.resolve({ LoginStatus: 'OK', User: mockUser, Token: 'abc' } as AuthResult)
      );

      component.login();
      await fixture.whenStable();

      expect(mockRouter.navigate).toHaveBeenCalledWith(['/custom-route']);
    });
  });

  describe('loadUser (via openMessage Continue)', () => {
    it('should handle error from loadUser', async () => {
      mockAuthService.userLogin.and.returnValue(
        Promise.resolve({
          LoginStatus: 'ExpiredOKToLogin',
          User: { ...mockUser, GraceLoginsRemaining: 3 },
          Token: '',
        } as AuthResult)
      );
      component.loginForm.patchValue({ username: 'user', password: 'pass' });
      component.guestUser = true;

      mockModalService.show.and.returnValue({
        content: { formclosed: true, formsaved: true, value: 'Continue' },
        hide: jasmine.createSpy('hide'),
      });

      component.login();
      await fixture.whenStable();

      mockAuthService.loadUser.and.returnValue(throwError('load error'));
      const consoleSpy = spyOn(console, 'log');

      onHiddenSubject.next({});

      expect(consoleSpy).toHaveBeenCalledWith('load error');
    });

    it('should set loginError when loadUser returns falsy response', async () => {
      mockAuthService.userLogin.and.returnValue(
        Promise.resolve({
          LoginStatus: 'ExpiredOKToLogin',
          User: { ...mockUser, GraceLoginsRemaining: 3 },
          Token: '',
        } as AuthResult)
      );
      component.loginForm.patchValue({ username: 'user', password: 'pass' });
      component.guestUser = true;

      mockModalService.show.and.returnValue({
        content: { formclosed: true, formsaved: true, value: 'Continue' },
        hide: jasmine.createSpy('hide'),
      });

      component.login();
      await fixture.whenStable();

      mockAuthService.loadUser.and.returnValue(of(null));
      const consoleSpy = spyOn(console, 'error');

      onHiddenSubject.next({});

      expect(component.loginError).toBeTrue();
      expect(component.loginStatus).toBe('LoadError');
    });
  });

  describe('openLinkMidasAccount (via processLogin NoMatch)', () => {
    it('should show LinkMidasToAD modal and call registerUser on Success', async () => {
      // Trigger NoMatch to call openLinkMidasAccount
      mockAuthService.userLogin.and.returnValue(
        Promise.resolve({ LoginStatus: 'NoMatch' as any, User: null, Token: '' } as AuthResult)
      );
      component.loginForm.patchValue({ username: 'aduser', password: 'adpass' });
      component.guestUser = true;

      const linkModal = {
        content: { formClosed: true, formSaved: false, loginStatus: 'Success', username: 'midasuser', password: 'midaspass' },
        hide: jasmine.createSpy('hide'),
      };
      mockModalService.show.and.returnValue(linkModal);

      component.login();
      await fixture.whenStable();

      // Trigger onHidden for the link midas modal
      onHiddenSubject.next({});

      // registerUser should have been called (registerADUser path since winUserToken is empty)
      expect(mockAuthService.registerADUser).toHaveBeenCalled();
    });

    it('should hide modal when loginStatus is not Success', async () => {
      mockAuthService.userLogin.and.returnValue(
        Promise.resolve({ LoginStatus: 'NoMatch' as any, User: null, Token: '' } as AuthResult)
      );
      component.loginForm.patchValue({ username: 'aduser', password: 'adpass' });
      component.guestUser = true;

      const linkModal = {
        content: { formClosed: true, formSaved: false, loginStatus: 'Failed', username: '', password: '' },
        hide: jasmine.createSpy('hide'),
      };
      mockModalService.show.and.returnValue(linkModal);

      component.login();
      await fixture.whenStable();

      onHiddenSubject.next({});

      expect(linkModal.hide).toHaveBeenCalled();
    });

    it('should not proceed when formClosed is false', async () => {
      mockAuthService.userLogin.and.returnValue(
        Promise.resolve({ LoginStatus: 'NoMatch' as any, User: null, Token: '' } as AuthResult)
      );
      component.loginForm.patchValue({ username: 'aduser', password: 'adpass' });
      component.guestUser = true;

      const linkModal = {
        content: { formClosed: false, loginStatus: '', username: '', password: '' },
        hide: jasmine.createSpy('hide'),
      };
      mockModalService.show.and.returnValue(linkModal);

      component.login();
      await fixture.whenStable();

      onHiddenSubject.next({});

      expect(mockAuthService.registerADUser).not.toHaveBeenCalled();
      expect(linkModal.hide).not.toHaveBeenCalled();
    });
  });

  describe('registerUser - CWUC path', () => {
    it('should register CWUC user when winUserToken is set', async () => {
      // Set up CWUC auto-login that returns NoMatch to store winUserToken
      mockAuthService.getAuthType.and.returnValue(of('CWUC'));
      mockAuthService.getCurrentWindowsUserToken.and.returnValue(of('cwuc-token'));
      mockAuthService.loginWithCurrentWindowsUserToken.and.returnValue(
        of({ Token: '', LoginStatus: 'NoMatch' as any, User: null })
      );

      const linkModal = {
        content: { formClosed: true, loginStatus: 'Success', username: 'midasuser', password: 'midaspass' },
        hide: jasmine.createSpy('hide'),
      };
      mockModalService.show.and.returnValue(linkModal);
      mockAuthService.registerCWUCUser.and.returnValue(of({ User: mockUser } as AuthResult));

      component.processAuthType();
      onHiddenSubject.next({});

      expect(mockAuthService.registerCWUCUser).toHaveBeenCalledWith('cwuc-token', 'midasuser', 'midaspass');
    });
  });

  describe('actionAfterRegisteringADUser', () => {
    it('should loadAuthenticatedUser when response has User', () => {
      const response = { User: mockUser, Token: 'tok' } as AuthResult;
      component['actionAfterRegisteringADUser'](response);

      expect(mockAuthService.setUserToken).toHaveBeenCalledWith(response);
      expect(mockAuthService.setUser).toHaveBeenCalled();
    });

    it('should set loginError when response has no User', () => {
      const hideSpy = jasmine.createSpy('hide');
      component.bsModalRef = { hide: hideSpy } as any;

      component['actionAfterRegisteringADUser']({ User: null, Token: '' } as AuthResult);

      expect(component.loginError).toBeTrue();
      expect(component.loginStatus).toBe('Error mapping AD user');
      expect(hideSpy).toHaveBeenCalled();
    });
  });

  describe('actionsAfterRegisteringCWUCUser', () => {
    it('should loadAuthenticatedUser when response has User', () => {
      const response = { User: mockUser } as AuthResult;
      component['actionsAfterRegisteringCWUCUser'](response);

      expect(mockAuthService.setUser).toHaveBeenCalledWith(mockUser);
    });

    it('should set loginError when response has no User', () => {
      const hideSpy = jasmine.createSpy('hide');
      component.bsModalRef = { hide: hideSpy } as any;

      component['actionsAfterRegisteringCWUCUser']({ User: null } as AuthResult);

      expect(component.loginError).toBeTrue();
      expect(component.loginStatus).toBe('Error mapping AD user');
      expect(hideSpy).toHaveBeenCalled();
    });
  });

  describe('registerUser error handling', () => {
    it('should set loginError and hide modal on registration error', () => {
      // Test the catchError branch directly via the private method
      const hideSpy = jasmine.createSpy('hide');
      component.bsModalRef = {
        content: { loginStatus: 'Success', username: 'midasuser', password: 'midaspass' },
        hide: hideSpy,
      } as any;
      component.loginForm.patchValue({ username: 'aduser', password: 'adpass' });
      mockAuthService.registerADUser.and.returnValue(throwError('reg error'));

      // Call registerUser directly - it returns an observable with catchError
      component['registerUser']().subscribe({
        error: () => {
          // expected
        },
      });

      expect(component.loginError).toBeTrue();
      expect(component.loginStatus).toBe('reg error');
      expect(hideSpy).toHaveBeenCalled();
    });
  });

  describe('isADConfigured', () => {
    it('should return true when authType is AD', () => {
      component.authType = 'AD' as any;
      expect(component.isADConfigured()).toBeTrue();
    });

    it('should return true when authType is CWUC', () => {
      component.authType = 'CWUC' as any;
      expect(component.isADConfigured()).toBeTrue();
    });

    it('should return false when authType is Midas', () => {
      component.authType = 'Midas' as any;
      expect(component.isADConfigured()).toBeFalse();
    });

    it('should return false when authType is SSO', () => {
      component.authType = 'SSO' as any;
      expect(component.isADConfigured()).toBeFalse();
    });
  });

  describe('getBodyHeight', () => {
    it('should return document clientHeight', () => {
      const result = component.getBodyHeight();
      expect(result).toBe(document.documentElement.clientHeight);
    });
  });

  describe('getImageTop', () => {
    it('should return 15% of body height when height > width (portrait)', () => {
      spyOnProperty(document.documentElement, 'clientHeight', 'get').and.returnValue(1000);
      spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(500);
      expect(component.getImageTop()).toBe(150);
    });

    it('should return 7% of body height when width >= height (landscape)', () => {
      spyOnProperty(document.documentElement, 'clientHeight', 'get').and.returnValue(500);
      spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1000);
      expect(component.getImageTop()).toBe(35);
    });
  });

  describe('getBtmImgHeight', () => {
    it('should return bodyHeight - 600 when portrait', () => {
      spyOnProperty(document.documentElement, 'clientHeight', 'get').and.returnValue(1000);
      spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(500);
      expect(component.getBtmImgHeight()).toBe(400);
    });

    it('should return max of (bodyHeight - 400, 500) when landscape', () => {
      spyOnProperty(document.documentElement, 'clientHeight', 'get').and.returnValue(800);
      spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1000);
      expect(component.getBtmImgHeight()).toBe(500);
    });

    it('should return 500 minimum when landscape and height is small', () => {
      spyOnProperty(document.documentElement, 'clientHeight', 'get').and.returnValue(600);
      spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1000);
      expect(component.getBtmImgHeight()).toBe(500);
    });

    it('should return bodyHeight - 400 when landscape and result > 500', () => {
      spyOnProperty(document.documentElement, 'clientHeight', 'get').and.returnValue(1200);
      spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1300);
      expect(component.getBtmImgHeight()).toBe(800);
    });
  });

  describe('openRDE', () => {
    it('should navigate to /rde/login', () => {
      component.openRDE();
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/rde/login']);
    });
  });

  describe('openCM', () => {
    it('should navigate to /login', () => {
      component.openCM();
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/login']);
    });
  });

  describe('openFocus', () => {
    it('should navigate to /focus', () => {
      component.openFocus();
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/focus']);
    });
  });

  describe('setExpanded', () => {
    it('should toggle expanded from false to true', () => {
      component.expanded = false;
      component.setExpanded();
      expect(component.expanded).toBeTrue();
    });

    it('should toggle expanded from true to false', () => {
      component.expanded = true;
      component.setExpanded();
      expect(component.expanded).toBeFalse();
    });
  });

  describe('closeAllModals', () => {
    it('should close all modals and return of(true)', () => {
      mockModalService.getModalsCount.and.returnValue(3);
      let result: boolean;
      component.closeAllModals().subscribe((v) => (result = v));
      expect(mockModalService.hide).toHaveBeenCalledTimes(3);
      expect(result).toBeTrue();
    });

    it('should not call hide when no modals are open', () => {
      mockModalService.getModalsCount.and.returnValue(0);
      component.closeAllModals().subscribe();
      expect(mockModalService.hide).not.toHaveBeenCalled();
    });
  });

  describe('anyError', () => {
    it('should return true when loginError is true', () => {
      component.loginError = true;
      mockAuthService.timedOut = false;
      mockAuthService.sessionExpired = false;
      mockAuthService.unauthorizedCall = false;
      expect(component.anyError()).toBeTrue();
    });

    it('should return true when timedOut is true', () => {
      component.loginError = false;
      mockAuthService.timedOut = true;
      expect(component.anyError()).toBeTrue();
    });

    it('should return true when sessionExpired is true', () => {
      component.loginError = false;
      mockAuthService.timedOut = false;
      mockAuthService.sessionExpired = true;
      expect(component.anyError()).toBeTrue();
    });

    it('should return true when unauthorizedCall is true', () => {
      component.loginError = false;
      mockAuthService.timedOut = false;
      mockAuthService.sessionExpired = false;
      mockAuthService.unauthorizedCall = true;
      expect(component.anyError()).toBeTrue();
    });

    it('should return false when all flags are false', () => {
      component.loginError = false;
      mockAuthService.timedOut = false;
      mockAuthService.sessionExpired = false;
      mockAuthService.unauthorizedCall = false;
      expect(component.anyError()).toBeFalse();
    });
  });

  describe('getBrandingMarkup', () => {
    it('should replace encoded single quotes with double quotes and bypass security', () => {
      const result = component.getBrandingMarkup();
      expect(mockSanitizer.bypassSecurityTrustHtml).toHaveBeenCalledWith('Some <b>HTML</b> with "quotes"');
    });
  });
});
