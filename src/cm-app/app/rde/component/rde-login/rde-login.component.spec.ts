import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { DomSanitizer } from '@angular/platform-browser';
import { BsModalService } from 'ngx-bootstrap/modal';
import { DeviceDetectorService } from 'ngx-device-detector';
import { ToastrService } from 'ngx-toastr';
import { BehaviorSubject, of } from 'rxjs';
import { AuthService, ELAService, MidasAppMode } from 'projects/cm-midas-api';
import { AuthenticationService } from 'src/cm-services/public-api';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { RdeLoginComponent } from './rde-login.component';

describe('RdeLoginComponent', () => {
  let component: RdeLoginComponent;
  let fixture: ComponentFixture<RdeLoginComponent>;

  const queryParamsSubject = new BehaviorSubject<any>({});

  const authServiceMock = {
    loggedIn: false,
    timedOut: false,
    unauthorizedCall: false,
    sessionExpired: false,
    Config: { DBServerName: 'test', DBServerNameSpace: 'ns', AppVersion: '1.0', BrandingMarkup: '' },
    getUser: jasmine.createSpy('getUser').and.returnValue({}),
    isAuthenticated: jasmine.createSpy('isAuthenticated').and.returnValue(false),
    logout: jasmine.createSpy('logout'),
    clearAppMode: jasmine.createSpy('clearAppMode'),
    isAppModeRDE: jasmine.createSpy('isAppModeRDE').and.returnValue(false),
    isAppModeFOCUSRDE: jasmine.createSpy('isAppModeFOCUSRDE').and.returnValue(false),
    getAuthType: jasmine.createSpy('getAuthType').and.returnValue(of('Midas')),
    setUserToken: jasmine.createSpy('setUserToken'),
    setUser: jasmine.createSpy('setUser'),
    setIdleParameters: jasmine.createSpy('setIdleParameters'),
    configureKeepAlive: jasmine.createSpy('configureKeepAlive'),
    updateSideBarState: jasmine.createSpy('updateSideBarState'),
    hasFunctionOrWorklistFunctionSecurity: jasmine.createSpy('hasFunctionOrWorklistFunctionSecurity').and.returnValue(false),
    userLogin: jasmine.createSpy('userLogin').and.returnValue(Promise.resolve({ LoginStatus: 'OK', User: {} })),
    loadUser: jasmine.createSpy('loadUser').and.returnValue(of({})),
    getCurrentWindowsUserToken: jasmine.createSpy('getCurrentWindowsUserToken').and.returnValue(of('')),
    loginWithCurrentWindowsUserToken: jasmine.createSpy('loginWithCurrentWindowsUserToken').and.returnValue(of({})),
    registerADUser: jasmine.createSpy('registerADUser').and.returnValue(of({})),
    registerCWUCUser: jasmine.createSpy('registerCWUCUser').and.returnValue(of({})),
    isGuestUser: jasmine.createSpy('isGuestUser').and.returnValue(false),
    idle: { stop: jasmine.createSpy('stop') },
    getLoginCPTCopyrightNotice: jasmine.createSpy('getLoginCPTCopyrightNotice'),
  };

  const routeMock = {
    snapshot: {
      params: {} as any,
      paramMap: { get: jasmine.createSpy('paramMapGet').and.returnValue(null) },
    },
    queryParams: queryParamsSubject.asObservable(),
  };

  const routerMock = {
    navigate: jasmine.createSpy('navigate'),
    getCurrentNavigation: jasmine.createSpy('getCurrentNavigation').and.returnValue(null),
  };

  const toastrMock = {
    success: jasmine.createSpy('success'),
    error: jasmine.createSpy('error'),
  };

  const modalServiceMock = {
    show: jasmine.createSpy('show').and.returnValue({ content: { formclosed: false }, hide: jasmine.createSpy('hide') }),
    onHidden: of(undefined),
    getModalsCount: jasmine.createSpy('getModalsCount').and.returnValue(0),
    hide: jasmine.createSpy('modalHide'),
  };

  const deviceServiceMock = {
    isDesktop: jasmine.createSpy('isDesktop').and.returnValue(true),
  };

  const commonPropertiesServiceMock = {
    getLoginCPTCopyrightNotice: jasmine.createSpy('getLoginCPTCopyrightNotice').and.returnValue(of('')),
  };

  const sanitizerMock = {
    sanitize: jasmine.createSpy('sanitize').and.returnValue(''),
    bypassSecurityTrustHtml: jasmine.createSpy('bypassSecurityTrustHtml').and.returnValue(''),
  };

  const apiAuthServiceMock = {
    getSamlResult: jasmine.createSpy('getSamlResult').and.returnValue(of({})),
    validateSSOUser: jasmine.createSpy('validateSSOUser').and.returnValue(of('Valid')),
    getSystemStatus: jasmine.createSpy('getSystemStatus').and.returnValue(of(false)),
  };

  const sessionStorageMock = {
    setItem: jasmine.createSpy('setItem'),
    getItem: jasmine.createSpy('getItem'),
    removeItem: jasmine.createSpy('removeItem'),
  };

  beforeEach(async () => {
    // Reset spies
    authServiceMock.loggedIn = false;
    authServiceMock.timedOut = false;
    authServiceMock.unauthorizedCall = false;
    authServiceMock.sessionExpired = false;
    authServiceMock.isAuthenticated.calls.reset();
    authServiceMock.isAuthenticated.and.returnValue(false);
    authServiceMock.logout.calls.reset();
    authServiceMock.clearAppMode.calls.reset();
    authServiceMock.getAuthType.calls.reset();
    authServiceMock.getAuthType.and.returnValue(of('Midas'));
    authServiceMock.isAppModeRDE.calls.reset();
    authServiceMock.isAppModeRDE.and.returnValue(false);
    authServiceMock.isAppModeFOCUSRDE.calls.reset();
    authServiceMock.isAppModeFOCUSRDE.and.returnValue(false);
    authServiceMock.setUserToken.calls.reset();
    authServiceMock.setUser.calls.reset();
    authServiceMock.setIdleParameters.calls.reset();
    authServiceMock.configureKeepAlive.calls.reset();
    authServiceMock.updateSideBarState.calls.reset();
    authServiceMock.userLogin.calls.reset();
    authServiceMock.userLogin.and.returnValue(Promise.resolve({ LoginStatus: 'OK', User: {} }));
    authServiceMock.idle.stop.calls.reset();
    routeMock.snapshot.params = {};
    routeMock.snapshot.paramMap.get.calls.reset();
    routeMock.snapshot.paramMap.get.and.returnValue(null);
    routerMock.navigate.calls.reset();
    routerMock.getCurrentNavigation.calls.reset();
    routerMock.getCurrentNavigation.and.returnValue(null);
    modalServiceMock.show.calls.reset();
    modalServiceMock.getModalsCount.calls.reset();
    modalServiceMock.getModalsCount.and.returnValue(0);
    modalServiceMock.hide.calls.reset();
    apiAuthServiceMock.getSamlResult.calls.reset();
    apiAuthServiceMock.validateSSOUser.calls.reset();
    apiAuthServiceMock.getSystemStatus.calls.reset();
    apiAuthServiceMock.getSystemStatus.and.returnValue(of(false));
    sessionStorageMock.setItem.calls.reset();
    sessionStorageMock.removeItem.calls.reset();
    queryParamsSubject.next({});

    await TestBed.configureTestingModule({
      declarations: [RdeLoginComponent],
      imports: [ReactiveFormsModule],
      providers: [
        UntypedFormBuilder,
        { provide: AuthenticationService, useValue: authServiceMock },
        { provide: ActivatedRoute, useValue: routeMock },
        { provide: Router, useValue: routerMock },
        { provide: ToastrService, useValue: toastrMock },
        { provide: BsModalService, useValue: modalServiceMock },
        { provide: DeviceDetectorService, useValue: deviceServiceMock },
        { provide: CommonPropertiesService, useValue: commonPropertiesServiceMock },
        { provide: DomSanitizer, useValue: sanitizerMock },
        { provide: AuthService, useValue: apiAuthServiceMock },
        { provide: ELAService, useValue: {} },
        { provide: SessionStorageService, useValue: sessionStorageMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(RdeLoginComponent);
    component = fixture.componentInstance;
  });

  describe('INITIAL STATE', () => {
    it('should create the component', () => {
      expect(component).toBeTruthy();
    });

    it('should set returnURL to /rde/home', () => {
      expect(component.returnURL).toBe('/rde/home');
    });

    it('should set primaryRoute to /rde/home', () => {
      expect(component.primaryRoute).toBe('/rde/home');
    });

    it('should set canChangePrimaryRoute to false', () => {
      expect(component.canChangePrimaryRoute).toBeFalse();
    });

    it('should have bypassParam as undefined initially', () => {
      expect(component.bypassParam).toBeUndefined();
    });
  });

  describe('CONSTRUCTOR', () => {
    it('should call idle.stop via parent constructor', () => {
      expect(authServiceMock.idle.stop).toHaveBeenCalled();
    });
  });

  describe('ngOnInit', () => {
    it('should run the namespace lock-out gate via checkSystemStatus', () => {
      spyOn<any>(component, 'checkSystemStatus');
      component.ngOnInit();
      expect(component['checkSystemStatus']).toHaveBeenCalled();
    });

    it('should query getSystemStatus and proceed with the RDE login flow when the namespace is available', () => {
      spyOn(component, 'loginAsSSOUser');
      component.ngOnInit();
      expect(apiAuthServiceMock.getSystemStatus).toHaveBeenCalled();
      expect(component.loginAsSSOUser).toHaveBeenCalled();
    });

    it('should NOT run the RDE login flow when the namespace is locked out', () => {
      apiAuthServiceMock.getSystemStatus.and.returnValue(of(true));
      spyOn(component, 'loginAsSSOUser');
      spyOn(component, 'processAuthType');
      component.ngOnInit();
      expect(component.systemUnavailable).toBeTrue();
      expect(component.loginAsSSOUser).not.toHaveBeenCalled();
      expect(component.processAuthType).not.toHaveBeenCalled();
      expect(authServiceMock.clearAppMode).not.toHaveBeenCalled();
    });
  });

  describe('onSystemAvailable (RDE login flow, run once checkSystemStatus confirms Midas is up)', () => {
    it('should call loginAsSSOUser', () => {
      spyOn(component, 'loginAsSSOUser');
      component.ngOnInit();
      expect(component.loginAsSSOUser).toHaveBeenCalled();
    });

    it('should set clearscreen to true', () => {
      spyOn(component, 'processAuthType');
      component.ngOnInit();
      expect(component.clearscreen).toBeTrue();
    });

    it('should reset authentication flags', () => {
      component.ngOnInit();
      expect(component.authenticationService.timedOut).toBeFalse();
      expect(component.authenticationService.unauthorizedCall).toBeFalse();
      expect(component.authenticationService.sessionExpired).toBeFalse();
    });

    it('should call clearAppMode', () => {
      component.ngOnInit();
      expect(authServiceMock.clearAppMode).toHaveBeenCalled();
    });

    describe('when user is authenticated', () => {
      it('should call logout', () => {
        authServiceMock.isAuthenticated.and.returnValue(true);
        component.ngOnInit();
        expect(authServiceMock.logout).toHaveBeenCalled();
      });
    });

    describe('when user is NOT authenticated', () => {
      it('should not call logout', () => {
        authServiceMock.isAuthenticated.and.returnValue(false);
        component.ngOnInit();
        expect(authServiceMock.logout).not.toHaveBeenCalled();
      });
    });

    describe('when bypassParam is present', () => {
      it('should set bypassParam from route snapshot', () => {
        routeMock.snapshot.params = { bypass: 'true' };
        spyOn(component, 'loginAsGuest');
        component.ngOnInit();
        expect(component.bypassParam).toBe('true');
      });

      it('should call loginAsGuest', () => {
        routeMock.snapshot.params = { bypass: 'true' };
        spyOn(component, 'loginAsGuest');
        component.ngOnInit();
        expect(component.loginAsGuest).toHaveBeenCalled();
      });

      it('should NOT call processAuthType', () => {
        routeMock.snapshot.params = { bypass: 'true' };
        spyOn(component, 'loginAsGuest');
        spyOn(component, 'processAuthType');
        component.ngOnInit();
        expect(component.processAuthType).not.toHaveBeenCalled();
      });
    });

    describe('when bypassParam is NOT present', () => {
      beforeEach(() => {
        routeMock.snapshot.params = {};
      });

      it('should call processAuthType when authType is falsy', () => {
        component.authType = undefined;
        spyOn(component, 'processAuthType');
        component.ngOnInit();
        expect(component.processAuthType).toHaveBeenCalled();
      });

      it('should NOT call processAuthType when authType is already set', () => {
        component.authType = 'Midas' as any;
        spyOn(component, 'processAuthType');
        component.ngOnInit();
        expect(component.processAuthType).not.toHaveBeenCalled();
      });

      it('should NOT call loginAsGuest', () => {
        spyOn(component, 'loginAsGuest');
        component.ngOnInit();
        expect(component.loginAsGuest).not.toHaveBeenCalled();
      });
    });

    describe('combined scenarios', () => {
      it('should logout authenticated user AND then handle bypassParam', () => {
        authServiceMock.isAuthenticated.and.returnValue(true);
        routeMock.snapshot.params = { bypass: 'yes' };
        spyOn(component, 'loginAsGuest');
        component.ngOnInit();
        expect(authServiceMock.logout).toHaveBeenCalled();
        expect(component.loginAsGuest).toHaveBeenCalled();
      });

      it('should logout authenticated user AND then processAuthType when no bypass', () => {
        authServiceMock.isAuthenticated.and.returnValue(true);
        routeMock.snapshot.params = {};
        component.authType = undefined;
        spyOn(component, 'processAuthType');
        component.ngOnInit();
        expect(authServiceMock.logout).toHaveBeenCalled();
        expect(component.processAuthType).toHaveBeenCalled();
      });
    });
  });
});
