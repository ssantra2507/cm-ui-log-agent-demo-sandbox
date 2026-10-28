import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { UntypedFormBuilder, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { DeviceDetectorService } from 'ngx-device-detector';
import { ToastrService } from 'ngx-toastr';
import { DomSanitizer } from '@angular/platform-browser';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { of, Subject } from 'rxjs';
import {
  AuthService,
  ELAService,
  FocusDefnCriteriaOrigin,
  FocusDefnType,
  MidasAppMode,
  UserFormForm,
} from 'projects/cm-midas-api';
import { FocusUnauthLoginComponent } from './focus-unauth-login.component';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { RdeService } from 'src/cm-services/core/rde.service';
import { AuthenticationService, CoreService } from 'src/cm-services/public-api';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';

describe('FocusUnauthLoginComponent', () => {
  let component: FocusUnauthLoginComponent;
  let fixture: ComponentFixture<FocusUnauthLoginComponent>;

  // Mock services
  const mockAuthenticationService = {
    timedOut: false,
    unauthorizedCall: false,
    sessionExpired: false,
    loggedIn: false,
    showSwitchSitesMenu: true,
    Config: {
      DBServerName: 'TestServer',
      DBServerNameSpace: 'TestNamespace',
      AppVersion: '1.0.0',
      BrandingImagePath: '',
      BrandingMarkup: '',
    },
    idle: { stop: jasmine.createSpy('stop') },
    logout: jasmine.createSpy('logout'),
    userLogin: jasmine.createSpy('userLogin').and.returnValue(
      Promise.resolve({ User: { OID: 123 } })
    ),
    clearAppMode: jasmine.createSpy('clearAppMode'),
    isAuthenticated: jasmine.createSpy('isAuthenticated').and.returnValue(false),
    isGuestUser: jasmine.createSpy('isGuestUser').and.returnValue(false),
    isAppModeFOCUSRDE: jasmine.createSpy('isAppModeFOCUSRDE').and.returnValue(true),
    isAppModeRDE: jasmine.createSpy('isAppModeRDE').and.returnValue(false),
    getAuthType: jasmine.createSpy('getAuthType').and.returnValue(of('Midas')),
    setUserToken: jasmine.createSpy('setUserToken'),
    setUser: jasmine.createSpy('setUser'),
    setIdleParameters: jasmine.createSpy('setIdleParameters'),
    configureKeepAlive: jasmine.createSpy('configureKeepAlive'),
    updateSideBarState: jasmine.createSpy('updateSideBarState'),
    hasFunctionOrWorklistFunctionSecurity: jasmine.createSpy('hasFunctionOrWorklistFunctionSecurity').and.returnValue(false),
    loadUser: jasmine.createSpy('loadUser').and.returnValue(of(null)),
    getCurrentWindowsUserToken: jasmine.createSpy('getCurrentWindowsUserToken').and.returnValue(of('')),
    loginWithCurrentWindowsUserToken: jasmine.createSpy('loginWithCurrentWindowsUserToken').and.returnValue(of({})),
    registerCWUCUser: jasmine.createSpy('registerCWUCUser').and.returnValue(of({})),
    registerADUser: jasmine.createSpy('registerADUser').and.returnValue(of({})),
  };

  const mockRoute = {
    snapshot: {
      queryParamMap: {
        get: jasmine.createSpy('get').and.returnValue(null),
      },
      paramMap: {
        get: jasmine.createSpy('get').and.returnValue(null),
      },
    },
    queryParams: of({}),
  };

  const mockRouter = {
    navigate: jasmine.createSpy('navigate'),
    getCurrentNavigation: jasmine.createSpy('getCurrentNavigation').and.returnValue(null),
  };

  const mockToastr = {
    success: jasmine.createSpy('success'),
    error: jasmine.createSpy('error'),
  };

  const mockModalService = {
    show: jasmine.createSpy('show'),
    hide: jasmine.createSpy('hide'),
    onHidden: new Subject<any>(),
    getModalsCount: jasmine.createSpy('getModalsCount').and.returnValue(0),
  };

  const mockDeviceService = {
    isDesktop: jasmine.createSpy('isDesktop').and.returnValue(true),
  };

  const mockRdeService = {
    selectedPatient: null,
  };

  const mockHelpService = {
    loadHelpDocument: jasmine.createSpy('loadHelpDocument'),
  };

  const mockCoreService = {
    requestUserFormGet: jasmine.createSpy('requestUserFormGet').and.returnValue(of({})),
  };

  const mockCommonPropertiesService = {
    getLoginCPTCopyrightNotice: jasmine.createSpy('getLoginCPTCopyrightNotice').and.returnValue(of('')),
  };

  const mockSanitizer = {
    bypassSecurityTrustHtml: jasmine.createSpy('bypassSecurityTrustHtml').and.callFake((val: string) => val),
  };

  const mockAuthService = {
    getSamlResult: jasmine.createSpy('getSamlResult').and.returnValue(of({})),
    validateSSOUser: jasmine.createSpy('validateSSOUser').and.returnValue(of('Valid')),
    getSystemStatus: jasmine.createSpy('getSystemStatus').and.returnValue(of(false)),
  };

  const mockSessionStorage = {
    removeItem: jasmine.createSpy('removeItem'),
    setItem: jasmine.createSpy('setItem'),
    getItem: jasmine.createSpy('getItem'),
  };

  const mockCustomValidators = {
    dictionaryRequiredValidator: jasmine.createSpy('dictionaryRequiredValidator').and.returnValue(() => null),
  };

  beforeEach(async () => {
    // Reset all spies
    mockAuthenticationService.logout.calls.reset();
    mockAuthenticationService.userLogin.calls.reset();
    mockAuthenticationService.userLogin.and.returnValue(
      Promise.resolve({ User: { OID: 123 } })
    );
    mockAuthenticationService.loggedIn = false;
    mockAuthenticationService.timedOut = false;
    mockAuthenticationService.unauthorizedCall = false;
    mockAuthenticationService.sessionExpired = false;
    mockSessionStorage.removeItem.calls.reset();
    mockRoute.snapshot.queryParamMap.get.and.returnValue(null);
    mockCoreService.requestUserFormGet.calls.reset();
    mockHelpService.loadHelpDocument.calls.reset();
    mockRdeService.selectedPatient = null;
    mockAuthService.getSystemStatus.calls.reset();
    mockAuthService.getSystemStatus.and.returnValue(of(false));

    await TestBed.configureTestingModule({
      declarations: [FocusUnauthLoginComponent],
      imports: [ReactiveFormsModule, FormsModule],
      providers: [
        UntypedFormBuilder,
        { provide: ActivatedRoute, useValue: mockRoute },
        { provide: Router, useValue: mockRouter },
        { provide: ToastrService, useValue: mockToastr },
        { provide: BsModalService, useValue: mockModalService },
        { provide: DeviceDetectorService, useValue: mockDeviceService },
        { provide: AuthenticationService, useValue: mockAuthenticationService },
        { provide: CMValidators, useValue: mockCustomValidators },
        { provide: RdeService, useValue: mockRdeService },
        { provide: HelpService, useValue: mockHelpService },
        { provide: CoreService, useValue: mockCoreService },
        { provide: CommonPropertiesService, useValue: mockCommonPropertiesService },
        { provide: DomSanitizer, useValue: mockSanitizer },
        { provide: AuthService, useValue: mockAuthService },
        { provide: ELAService, useValue: {} },
        { provide: SessionStorageService, useValue: mockSessionStorage },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(FocusUnauthLoginComponent);
    component = fixture.componentInstance;
    // Override sessionStorage since parent constructor creates its own instance
    component['sessionStorage'] = mockSessionStorage as any;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have default userFocusPermissions', () => {
      expect(component.userFocusPermissions).toBe('E,P,PR');
    });

    it('should have tokenReady set to false', () => {
      expect(component.tokenReady).toBeFalse();
    });

    it('should have focusForm with Focus control', () => {
      expect(component.focusForm.contains('Focus')).toBeTrue();
    });

    it('should set returnURL to /focus/home in constructor', () => {
      expect(component.returnURL).toBe('/focus/home');
    });

    it('should set primaryRoute to /focus/home in constructor', () => {
      expect(component.primaryRoute).toBe('/focus/home');
    });

    it('should set canChangePrimaryRoute to false in constructor', () => {
      expect(component.canChangePrimaryRoute).toBeFalse();
    });

    it('should have copyright from Utilities', () => {
      expect(component.copyright).toBeDefined();
    });

    it('should have cptCopyright$ observable', () => {
      expect(component.cptCopyright$).toBeDefined();
    });
  });

  describe('ngOnInit', () => {
    it('should run the namespace lock-out gate via checkSystemStatus', () => {
      spyOn<any>(component, 'checkSystemStatus');
      component.ngOnInit();
      expect(component['checkSystemStatus']).toHaveBeenCalled();
    });

    it('should query getSystemStatus and proceed with the Focus login flow when the namespace is available', () => {
      component.ngOnInit();
      expect(mockAuthService.getSystemStatus).toHaveBeenCalled();
      expect(mockAuthenticationService.logout).toHaveBeenCalled();
    });

    it('should NOT run the Focus login flow when the namespace is locked out', () => {
      mockAuthService.getSystemStatus.and.returnValue(of(true));
      component.ngOnInit();
      expect(component.systemUnavailable).toBeTrue();
      expect(mockAuthenticationService.logout).not.toHaveBeenCalled();
      expect(mockSessionStorage.removeItem).not.toHaveBeenCalledWith('NameID');
    });
  });

  describe('onSystemAvailable (Focus (Unauthenticated) login flow, run once checkSystemStatus confirms Midas is up)', () => {
    it('should set timedOut to false', () => {
      component.ngOnInit();
      expect(mockAuthenticationService.timedOut).toBeFalse();
    });

    it('should set unauthorizedCall to false', () => {
      component.ngOnInit();
      expect(mockAuthenticationService.unauthorizedCall).toBeFalse();
    });

    it('should set sessionExpired to false', () => {
      component.ngOnInit();
      expect(mockAuthenticationService.sessionExpired).toBeFalse();
    });

    it('should remove NameID from session storage', () => {
      component.ngOnInit();
      expect(mockSessionStorage.removeItem).toHaveBeenCalledWith('NameID');
    });

    it('should call logout on authenticationService', () => {
      component.ngOnInit();
      expect(mockAuthenticationService.logout).toHaveBeenCalled();
    });

    it('should set showSwitchSitesMenu to true when menu param is absent', () => {
      mockRoute.snapshot.queryParamMap.get.and.returnValue(null);
      component.ngOnInit();
      expect(mockAuthenticationService.showSwitchSitesMenu).toBeTrue();
    });

    it('should set showSwitchSitesMenu to false when menu param is present', () => {
      mockRoute.snapshot.queryParamMap.get.and.returnValue('someValue');
      component.ngOnInit();
      expect(mockAuthenticationService.showSwitchSitesMenu).toBeFalse();
    });

    it('should call updateUserFocusPermissions', fakeAsync(() => {
      mockAuthenticationService.userLogin.and.returnValue(
        Promise.resolve({ User: { OID: 456 } })
      );
      component.ngOnInit();
      tick();
      expect(mockAuthenticationService.userLogin).toHaveBeenCalledWith('', '', MidasAppMode.FOCUSRDE);
    }));
  });

  describe('updateUserFocusPermissions (private)', () => {
    it('should update userFocusPermissions on successful login', fakeAsync(() => {
      mockAuthenticationService.userLogin.and.returnValue(
        Promise.resolve({ User: { OID: 789 } })
      );
      component.ngOnInit();
      tick();
      expect(component.userFocusPermissions).toBe('E,P,PR,^789^FNA');
      expect(mockAuthenticationService.loggedIn).toBeFalse();
      expect(component.tokenReady).toBeTrue();
    }));

    it('should handle null User gracefully using optional chaining', fakeAsync(() => {
      mockAuthenticationService.userLogin.and.returnValue(
        Promise.resolve({ User: null })
      );
      component.ngOnInit();
      tick();
      expect(component.userFocusPermissions).toContain('^undefined^FNA');
      expect(component.tokenReady).toBeTrue();
    }));

    it('should set tokenReady to true on login failure (catch)', fakeAsync(() => {
      mockAuthenticationService.userLogin.and.returnValue(
        Promise.reject(new Error('Login failed'))
      );
      component.ngOnInit();
      tick();
      expect(component.tokenReady).toBeTrue();
    }));

    it('should set loggedIn to false after successful login', fakeAsync(() => {
      mockAuthenticationService.userLogin.and.returnValue(
        Promise.resolve({ User: { OID: 100 } })
      );
      component.ngOnInit();
      tick();
      expect(mockAuthenticationService.loggedIn).toBeFalse();
    }));
  });

  describe('loginFocusUnauth', () => {
    beforeEach(() => {
      component.focusForm.setValue({ Focus: { OID: 42, Name: 'Test Focus' } as any });
      component.returnURL = '/focus/home';
    });

    it('should reset selectedPatient to null', () => {
      const formData: UserFormForm = {
        OID: 42,
        Origin: FocusDefnCriteriaOrigin.Focus,
        Type: FocusDefnType.Process,
      } as UserFormForm;
      mockCoreService.requestUserFormGet.and.returnValue(of(formData));
      component.loginFocusUnauth();
      expect(mockRdeService.selectedPatient).toBeNull();
    });

    it('should call coreService.requestUserFormGet with correct params', () => {
      const formData: UserFormForm = {
        OID: 42,
        Origin: FocusDefnCriteriaOrigin.Focus,
        Type: FocusDefnType.Encounter,
      } as UserFormForm;
      mockCoreService.requestUserFormGet.and.returnValue(of(formData));
      component.loginFocusUnauth();
      expect(mockCoreService.requestUserFormGet).toHaveBeenCalledWith({
        FormOID: 42,
        BasicInfoOnly: true,
      });
    });

    it('should set returnURL to /focus/forms/{OID} when Origin is Focus and Type is Process', () => {
      const formData: UserFormForm = {
        OID: 55,
        Origin: FocusDefnCriteriaOrigin.Focus,
        Type: FocusDefnType.Process,
      } as UserFormForm;
      mockCoreService.requestUserFormGet.and.returnValue(of(formData));
      spyOn(component, 'loginAsGuest');
      component.loginFocusUnauth();
      expect(component.returnURL).toBe('/focus/forms/55');
      expect(component.primaryRoute).toBe('/focus/forms/55');
      expect(component.loginAsGuest).toHaveBeenCalled();
    });

    it('should set returnURL to /focus/home/{OID} when Origin is Focus and Type is NOT Process', () => {
      const formData: UserFormForm = {
        OID: 66,
        Origin: FocusDefnCriteriaOrigin.Focus,
        Type: FocusDefnType.Encounter,
      } as UserFormForm;
      mockCoreService.requestUserFormGet.and.returnValue(of(formData));
      spyOn(component, 'loginAsGuest');
      component.loginFocusUnauth();
      expect(component.returnURL).toBe('/focus/home/66');
      expect(component.primaryRoute).toBe('/focus/home/66');
      expect(component.loginAsGuest).toHaveBeenCalled();
    });

    it('should reset Focus form when Origin is NOT Focus', () => {
      const formData: UserFormForm = {
        OID: 77,
        Origin: FocusDefnCriteriaOrigin.ExtendedScreen,
        Type: FocusDefnType.Process,
      } as UserFormForm;
      mockCoreService.requestUserFormGet.and.returnValue(of(formData));
      spyOn(component, 'loginAsGuest');
      component.loginFocusUnauth();
      expect(component.focusForm.value.Focus).toBe('');
      expect(component.loginAsGuest).not.toHaveBeenCalled();
    });

    it('should reset Focus form when returnURL is NOT /focus/home', () => {
      component.returnURL = '/some/other/url';
      const formData: UserFormForm = {
        OID: 88,
        Origin: FocusDefnCriteriaOrigin.Focus,
        Type: FocusDefnType.Process,
      } as UserFormForm;
      mockCoreService.requestUserFormGet.and.returnValue(of(formData));
      spyOn(component, 'loginAsGuest');
      component.loginFocusUnauth();
      expect(component.focusForm.value.Focus).toBe('');
      expect(component.loginAsGuest).not.toHaveBeenCalled();
    });

    it('should call loginAsGuest when Origin is Focus and returnURL is /focus/home', () => {
      const formData: UserFormForm = {
        OID: 99,
        Origin: FocusDefnCriteriaOrigin.Focus,
        Type: FocusDefnType.Patient,
      } as UserFormForm;
      mockCoreService.requestUserFormGet.and.returnValue(of(formData));
      spyOn(component, 'loginAsGuest');
      component.loginFocusUnauth();
      expect(component.loginAsGuest).toHaveBeenCalled();
    });
  });

  describe('loadHelpDocument', () => {
    it('should call helpService.loadHelpDocument with Lookup_FocusLookup', () => {
      component.loadHelpDocument();
      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('Lookup_FocusLookup');
    });
  });

  describe('INHERITED METHODS', () => {
    it('should have focusForm defined', () => {
      expect(component.focusForm).toBeDefined();
    });

    it('should have loginForm defined from parent', () => {
      expect(component.loginForm).toBeDefined();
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

    describe('getBodyHeight', () => {
      it('should return document client height', () => {
        const result = component.getBodyHeight();
        expect(result).toBe(document.documentElement.clientHeight);
      });
    });

    describe('footerLinkClicked', () => {
      it('should open symplr customer support URL for contact event', () => {
        spyOn(window, 'open');
        component.footerLinkClicked({ detail: 'contact' });
        expect(window.open).toHaveBeenCalledWith('http://www.symplr.com/customer-support', '_blank');
      });

      it('should open base symplr URL for non-contact event', () => {
        spyOn(window, 'open');
        component.footerLinkClicked({ detail: 'other' });
        expect(window.open).toHaveBeenCalledWith('http://www.symplr.com', '_blank');
      });
    });

    describe('closeAllModals', () => {
      it('should close all open modals and return of(true)', () => {
        mockModalService.getModalsCount.and.returnValue(3);
        component.closeAllModals().subscribe((result) => {
          expect(result).toBeTrue();
        });
        expect(mockModalService.hide).toHaveBeenCalledTimes(3);
      });

      it('should handle zero modals open', () => {
        mockModalService.getModalsCount.and.returnValue(0);
        mockModalService.hide.calls.reset();
        component.closeAllModals().subscribe((result) => {
          expect(result).toBeTrue();
        });
        expect(mockModalService.hide).not.toHaveBeenCalled();
      });
    });

    describe('anyError', () => {
      it('should return true when loginError is true', () => {
        component.loginError = true;
        mockAuthenticationService.timedOut = false;
        mockAuthenticationService.sessionExpired = false;
        mockAuthenticationService.unauthorizedCall = false;
        expect(component.anyError()).toBeTrue();
      });

      it('should return true when timedOut is true', () => {
        component.loginError = false;
        mockAuthenticationService.timedOut = true;
        expect(component.anyError()).toBeTrue();
      });

      it('should return true when sessionExpired is true', () => {
        component.loginError = false;
        mockAuthenticationService.timedOut = false;
        mockAuthenticationService.sessionExpired = true;
        expect(component.anyError()).toBeTrue();
      });

      it('should return true when unauthorizedCall is true', () => {
        component.loginError = false;
        mockAuthenticationService.timedOut = false;
        mockAuthenticationService.sessionExpired = false;
        mockAuthenticationService.unauthorizedCall = true;
        expect(component.anyError()).toBeTrue();
      });

      it('should return false when all error flags are false', () => {
        component.loginError = false;
        mockAuthenticationService.timedOut = false;
        mockAuthenticationService.sessionExpired = false;
        mockAuthenticationService.unauthorizedCall = false;
        expect(component.anyError()).toBeFalse();
      });
    });

    describe('isADConfigured', () => {
      it('should return true when authType is AD', () => {
        component['authType'] = 'AD' as any;
        expect(component.isADConfigured()).toBeTrue();
      });

      it('should return true when authType is CWUC', () => {
        component['authType'] = 'CWUC' as any;
        expect(component.isADConfigured()).toBeTrue();
      });

      it('should return false when authType is Midas', () => {
        component['authType'] = 'Midas' as any;
        expect(component.isADConfigured()).toBeFalse();
      });
    });

    describe('disableSSOLogin', () => {
      it('should return false when authType is not SSO', () => {
        component['authType'] = 'Midas' as any;
        expect(component.disableSSOLogin()).toBeFalse();
      });

      it('should return false when authType is SSO and username is entered', () => {
        component['authType'] = 'SSO' as any;
        component.loginForm.patchValue({ username: 'testuser' });
        expect(component.disableSSOLogin()).toBeFalse();
      });

      it('should return false when authType is SSO and notSSOLogin is true', () => {
        component['authType'] = 'SSO' as any;
        component.notSSOLogin = true;
        expect(component.disableSSOLogin()).toBeFalse();
      });

      it('should return true when authType is SSO, no username, and notSSOLogin is false', () => {
        component['authType'] = 'SSO' as any;
        component.loginForm.patchValue({ username: null });
        component.notSSOLogin = false;
        expect(component.disableSSOLogin()).toBeTrue();
      });
    });
  });

  describe('TEMPLATE INTERACTIONS', () => {
    it('should have tokenReady controlling visibility', () => {
      component.tokenReady = false;
      expect(component.tokenReady).toBeFalse();
      component.tokenReady = true;
      expect(component.tokenReady).toBeTrue();
    });
  });
});
