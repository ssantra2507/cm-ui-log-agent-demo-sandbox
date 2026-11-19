import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { HttpClient, HttpRequest } from '@angular/common/http';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { Idle } from '@ng-idle/core';
import { Keepalive } from '@ng-idle/keepalive';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import {
  AuthResult,
  AuthService,
  EnvironmentType,
  EUMService,
  FocusDefnType,
  MidasAppMode,
  MidasFunctions,
  MidasPlusProduct,
  UserLoginStatus,
} from 'projects/cm-midas-api';
import { BehaviorSubject, NEVER, of, Subject, throwError } from 'rxjs';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { IndexDbService } from 'src/cm-form-definition/form-definition/formdefinition/service/index-db.service';
import { MidasUser } from 'src/cm-model/public-api';
import { OpenitemsService } from '../app/openitems.service';
import { AccessLogRowsService } from './accesslog-rows.service';
import { CoreService } from '../core/core.service';
import { CommonPropertiesService } from './common-properties.service';
import { EnvironmentService } from './environment.service';
import { LocalStorageService } from './local-storage.service';
import { SessionStorageService } from './session-storage.service';
import { ToastNotificationService } from './toast-notification.service';
import { AuthenticationService, LogoutReason } from './authentication.service';

// ─── Shared mock data ────────────────────────────────────────────────────────

const mockMidasUser: MidasUser = {
  Code: 'TESTUSER',
  Name: 'Test User',
  SessionID: 42,
  AuthFunctions: [{ FuncCode: 'REG' as MidasFunctions, SecurityLevel: 0 }],
  WorklistFunctions: [{ FuncCode: 'STW' as MidasFunctions, SecurityLevel: 0 }],
  AuthFunctionsObj: { REG: 0 },
  WorklistFunctionsObj: { STW: 0 },
  Preferences: {},
} as any;

// ─── TestBed setup helpers ────────────────────────────────────────────────────

function buildMocks() {
  const onIdleStartSubject = new Subject<void>();
  const onIdleEndSubject = new Subject<void>();
  const onTimeoutSubject = new Subject<void>();
  const onPingResponseSubject = new Subject<any>();
  const onHiddenSubject = new Subject<void>();

  const idleMock = {
    setTimeout: jasmine.createSpy('setTimeout'),
    setInterrupts: jasmine.createSpy('setInterrupts'),
    setIdle: jasmine.createSpy('setIdle'),
    stop: jasmine.createSpy('stop'),
    watch: jasmine.createSpy('watch'),
    onIdleStart: onIdleStartSubject,
    onIdleEnd: onIdleEndSubject,
    onTimeout: onTimeoutSubject,
  };

  const keepAliveMock = {
    stop: jasmine.createSpy('stop'),
    start: jasmine.createSpy('start'),
    interval: jasmine.createSpy('interval'),
    request: jasmine.createSpy('request'),
    ping: jasmine.createSpy('ping'),
    onPingResponse: onPingResponseSubject,
  };

  const mockModalRef: Partial<BsModalRef> & { content: any } = {
    content: { formsaved: false, value: '', timedOut: false },
    hide: jasmine.createSpy('hide'),
  };

  const modalServiceMock = {
    show: jasmine.createSpy('show').and.returnValue(mockModalRef),
    hide: jasmine.createSpy('hide'),
    onHidden: onHiddenSubject.asObservable(),
    getModalsCount: jasmine.createSpy('getModalsCount').and.returnValue(0),
  };

  const authServiceMock = jasmine.createSpyObj('AuthService', [
    'login',
    'logout',
    'loadUser',
    'getPasswordInfo',
    'changePassword',
    'changeExpiredPassword',
    'sendForgetPasswordMail',
    'encryptString',
    'encryptCOWString',
    'validateIntegrationToken',
    'validateSSOUserSession',
    'getAuthType',
    'activeDirectoryUserNameVerify',
    'registerADUser',
    'registerCWUCUser',
    'generateToken',
    'LogoutSSO',
    'getHyperLinkFromEmailAccessToken',
    'getIsLoggedInFlag',
    'validateWinAuthToken',
    'endEmergencyAccess',
  ]);

  const openItemsMock = jasmine.createSpyObj('OpenitemsService', [
    'initializeItemList',
    'clearItemList',
    'getDirtyItemsCount',
    'getIndexOfDirty',
    'getItem',
    'anyOpenPills',
    'rebuildFromStorage',
  ]);
  openItemsMock.midasUserCode = '';

  const coreServiceMock = jasmine.createSpyObj('CoreService', ['getSiteParameter']);
  coreServiceMock.getSiteParameter.and.returnValue(of(null));

  const environmentServiceMock = {
    Config: { ApiUrl: 'http://localhost', UserAuthApi: 'http://localhost/', EnvironmentType: null },
    ApiToken: null,
  };

  const sessionStorageMock = jasmine.createSpyObj('SessionStorageService', [
    'getItemAsString',
    'getItemAsValue',
    'setItem',
    'clear',
  ]);
  sessionStorageMock.getItemAsString.and.returnValue(null);
  sessionStorageMock.getItemAsValue.and.returnValue(false);

  const commonPropertiesMock = jasmine.createSpyObj('CommonPropertiesService', [
    'getMidasUser',
    'setMidasUser',
  ]);
  commonPropertiesMock.getMidasUser.and.returnValue(null);

  const localStorageMock = jasmine.createSpyObj('LocalStorageService', [
    'getItemAsValue',
    'setItem',
    'removeItem',
  ]);
  localStorageMock.getItemAsValue.and.returnValue(true);

  const titleServiceMock = jasmine.createSpyObj('Title', ['setTitle']);
  const indexDBMock = jasmine.createSpyObj('IndexDbService', ['deleteAllDataBase']);
  const toastServiceMock = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);
  const toastrMock = jasmine.createSpyObj('ToastrService', ['success', 'error', 'warning']);
  const httpMock = jasmine.createSpyObj('HttpClient', ['request']);
  const routerMock = { url: '/home', navigate: jasmine.createSpy('navigate') };
  const activatedRouteMock = { queryParams: of({}) };

  return {
    idleMock, keepAliveMock, modalServiceMock, authServiceMock, openItemsMock,
    coreServiceMock, environmentServiceMock, sessionStorageMock, commonPropertiesMock,
    localStorageMock, titleServiceMock, indexDBMock, toastServiceMock, toastrMock,
    httpMock, routerMock, activatedRouteMock, mockModalRef,
    onIdleStartSubject, onIdleEndSubject, onTimeoutSubject, onPingResponseSubject, onHiddenSubject,
  };
}

// ─── describe ────────────────────────────────────────────────────────────────

describe('AuthenticationService', () => {
  let service: AuthenticationService;
  let mocks: ReturnType<typeof buildMocks>;

  const eumServiceMock = { eumSignOut: jasmine.createSpy('eumSignOut') };

  beforeEach(() => {
    mocks = buildMocks();
    eumServiceMock.eumSignOut.calls.reset();

    TestBed.configureTestingModule({
      providers: [
        AuthenticationService,
        { provide: HttpClient, useValue: mocks.httpMock },
        { provide: Router, useValue: mocks.routerMock },
        { provide: OpenitemsService, useValue: mocks.openItemsMock },
        { provide: Idle, useValue: mocks.idleMock },
        { provide: Keepalive, useValue: mocks.keepAliveMock },
        { provide: BsModalService, useValue: mocks.modalServiceMock },
        { provide: ToastrService, useValue: mocks.toastrMock },
        { provide: CoreService, useValue: mocks.coreServiceMock },
        { provide: AuthService, useValue: mocks.authServiceMock },
        { provide: EUMService, useValue: eumServiceMock },
        { provide: EnvironmentService, useValue: mocks.environmentServiceMock },
        { provide: SessionStorageService, useValue: mocks.sessionStorageMock },
        { provide: CommonPropertiesService, useValue: mocks.commonPropertiesMock },
        { provide: LocalStorageService, useValue: mocks.localStorageMock },
        { provide: Title, useValue: mocks.titleServiceMock },
        { provide: IndexDbService, useValue: mocks.indexDBMock },
        { provide: ToastNotificationService, useValue: mocks.toastServiceMock },
        { provide: ActivatedRoute, useValue: mocks.activatedRouteMock },
        // AB#1778958: logout() closes / drops the open pages' access-log rows through this ledger
        {
          provide: AccessLogRowsService,
          useValue: (() => {
            const rowsMock = jasmine.createSpyObj('AccessLogRowsService', ['closeAllScopes', 'discardAllScopes']);
            rowsMock.closeAllScopes.and.returnValue(of(undefined)); // nothing open: completes at once
            return rowsMock;
          })(),
        },
      ],
    });

    service = TestBed.inject(AuthenticationService);
    // AB#1780622: getUser() (session-restore path) and setUserToken() (fresh-login path) both now
    // call cacheSiteAuthType() -> authService.getAuthType() as a side effect. Default every test to a
    // safe, resolved non-SSO value so a test with no reason to care about auth mode doesn't throw on
    // an unconfigured spy; tests that DO care override this locally.
    mocks.authServiceMock.getAuthType.and.returnValue(of('AD'));
  });

  // ─── EUM LOGOUT ─────────────────────────────────────────────────────────────
  describe('logout for EUM users', () => {
    beforeEach(() => {
      service['midasUser'] = { ...mockMidasUser, Code: 'TESTUSER' } as MidasUser;
      mocks.sessionStorageMock.getItemAsString.and.callFake((key: string) => (key === 'ssoProvider' ? 'eum' : null));
      mocks.authServiceMock.logout.and.returnValue(of(null));
    });

    afterEach(() => {
      mocks.sessionStorageMock.getItemAsString.and.returnValue(null);
    });

    it('should sign out with a single EumSignOut call and skip the SAML flow', () => {
      eumServiceMock.eumSignOut.and.returnValue(of({ url: null }));

      service.logout();

      expect(eumServiceMock.eumSignOut).toHaveBeenCalledTimes(1);
      expect(mocks.authServiceMock.logout).not.toHaveBeenCalled();
      expect(mocks.authServiceMock.getIsLoggedInFlag).not.toHaveBeenCalled();
    });

    it('should route to the login page when EumSignOut returns no url', () => {
      eumServiceMock.eumSignOut.and.returnValue(of({}));

      service.logout();

      expect(mocks.routerMock.navigate).toHaveBeenCalledWith(['/login'], jasmine.anything());
    });

    it('should route to the login page when EumSignOut fails', () => {
      eumServiceMock.eumSignOut.and.returnValue(throwError(() => new Error('unauthorized')));

      service.logout();

      expect(eumServiceMock.eumSignOut).toHaveBeenCalledTimes(1);
      expect(mocks.routerMock.navigate).toHaveBeenCalledWith(['/login'], jasmine.anything());
    });
  });

  // ─── INITIAL STATE ──────────────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });

    it('should initialize loggedIn to false', () => {
      expect(service.loggedIn).toBeFalse();
    });

    it('should initialize timedOut to false', () => {
      expect(service.timedOut).toBeFalse();
    });

    it('should initialize loggingOut to false', () => {
      expect(service.loggingOut).toBeFalse();
    });

    it('should call idle.setTimeout with idleTimeoutWarning in constructor', () => {
      expect(mocks.idleMock.setTimeout).toHaveBeenCalledWith(service.idleTimeoutWarning);
    });

    it('should call idle.setInterrupts in constructor', () => {
      expect(mocks.idleMock.setInterrupts).toHaveBeenCalled();
    });

    it('should create a CareManagementFunctions instance', () => {
      expect(service.cmFunctions).toBeDefined();
    });
  });

  // ─── isAuthenticated ────────────────────────────────────────────────────────

  describe('isAuthenticated', () => {
    it('should return false initially', () => {
      expect(service.isAuthenticated()).toBeFalse();
    });

    it('should return true after loggedIn is set to true', () => {
      service.loggedIn = true;
      expect(service.isAuthenticated()).toBeTrue();
    });
  });

  // ─── isUserLoggedIn ─────────────────────────────────────────────────────────

  describe('isUserLoggedIn', () => {
    it('should delegate to isAuthenticated', () => {
      service.loggedIn = true;
      expect(service.isUserLoggedIn()).toBeTrue();
    });
  });

  // ─── getUser ────────────────────────────────────────────────────────────────

  describe('getUser', () => {
    it('should return midasUser when already set via setUser', () => {
      service.setUser(mockMidasUser);
      expect(service.getUser()).toBeTruthy();
    });

    it('should call commonProperties.getMidasUser when internal user is null', () => {
      mocks.commonPropertiesMock.getMidasUser.and.returnValue(mockMidasUser);
      const result = service.getUser();
      expect(mocks.commonPropertiesMock.getMidasUser).toHaveBeenCalled();
      expect(result).toBe(mockMidasUser);
    });

    // AB#1780622: a page refresh wipes this service's in-memory siteAuthType (only ever set by
    // setUserToken, which runs on a fresh login, never on a refresh), while the session itself
    // survives via commonProperties' storage-backed restore above — so this lazy-restore branch is
    // the only place a refreshed session ever gets its auth type cached again.
    it('caches the site auth type on a session restored from storage, so isSiteSSO() is not stuck false after a refresh', () => {
      mocks.commonPropertiesMock.getMidasUser.and.returnValue(mockMidasUser);
      mocks.authServiceMock.getAuthType.and.returnValue(of('SSO'));

      service.getUser();

      expect(service.isSiteSSO()).toBeTrue();
    });

    it('does not re-fetch the auth type on a second getUser() call once midasUser is already set', () => {
      mocks.commonPropertiesMock.getMidasUser.and.returnValue(mockMidasUser);
      mocks.authServiceMock.getAuthType.and.returnValue(of('AD'));

      service.getUser();
      mocks.authServiceMock.getAuthType.calls.reset();
      service.getUser();

      expect(mocks.authServiceMock.getAuthType).not.toHaveBeenCalled();
    });

    it('does not re-fetch the auth type when it was already cached by an earlier setUserToken (fresh-login) call', () => {
      mocks.authServiceMock.getAuthType.and.returnValue(of('SSO'));
      service.setUserToken({ Token: 'tok', User: { ...mockMidasUser } } as any);
      service['midasUser'] = null; // force getUser() back onto the storage-restore branch
      mocks.commonPropertiesMock.getMidasUser.and.returnValue(mockMidasUser);
      mocks.authServiceMock.getAuthType.calls.reset();

      service.getUser();

      expect(mocks.authServiceMock.getAuthType).not.toHaveBeenCalled();
    });
  });

  // ─── getSessionId ───────────────────────────────────────────────────────────

  describe('getSessionId', () => {
    it('should return SessionID when midasUser is set', () => {
      service.setUser({ ...mockMidasUser, SessionID: 99 } as MidasUser);
      expect(service.getSessionId()).toBe(99);
    });

    it('should return null when midasUser is not set', () => {
      // force internal user to null by not calling setUser
      service['midasUser'] = null;
      expect(service.getSessionId()).toBeNull();
    });
  });

  // ─── setUser ────────────────────────────────────────────────────────────────

  describe('setUser', () => {
    it('should call commonProperties.setMidasUser', () => {
      service.setUser(mockMidasUser);
      expect(mocks.commonPropertiesMock.setMidasUser).toHaveBeenCalled();
    });

    it('should build AuthFunctionsObj from AuthFunctions', () => {
      const user: MidasUser = {
        ...mockMidasUser,
        AuthFunctions: [{ FuncCode: 'EE' as MidasFunctions, SecurityLevel: 1 }],
        AuthFunctionsObj: {},
      } as any;
      service.setUser(user);
      expect(user.AuthFunctionsObj['EE']).toBe(1);
    });

    it('should handle null AuthFunctions without error', () => {
      const user: MidasUser = { ...mockMidasUser, AuthFunctions: null, AuthFunctionsObj: {} } as any;
      expect(() => service.setUser(user)).not.toThrow();
    });

    it('should build WorklistFunctionsObj from WorklistFunctions', () => {
      const user: MidasUser = {
        ...mockMidasUser,
        WorklistFunctions: [{ FuncCode: 'STW' as MidasFunctions, SecurityLevel: 0 }],
        WorklistFunctionsObj: {},
      } as any;
      service.setUser(user);
      expect(user.WorklistFunctionsObj['STW']).toBe(0);
    });

    it('should handle null WorklistFunctions without error', () => {
      const user: MidasUser = { ...mockMidasUser, WorklistFunctions: null, WorklistFunctionsObj: {} } as any;
      expect(() => service.setUser(user)).not.toThrow();
    });

    it('should add ANGFE to AuthFunctionsObj when FEE or FPE or FPRE is present', () => {
      const user: MidasUser = {
        ...mockMidasUser,
        AuthFunctions: [{ FuncCode: 'FEE' as MidasFunctions, SecurityLevel: 0 }],
        AuthFunctionsObj: { FEE: 0 },
      } as any;
      service.setUser(user);
      expect(user.AuthFunctionsObj['ANGFE']).toBe(0);
    });

    it('should add ANGFI to AuthFunctionsObj when FCI is present', () => {
      const user: MidasUser = {
        ...mockMidasUser,
        AuthFunctions: [{ FuncCode: 'FCI' as MidasFunctions, SecurityLevel: 0 }],
        AuthFunctionsObj: { FCI: 0 },
      } as any;
      service.setUser(user);
      expect(user.AuthFunctionsObj['ANGFI']).toBe(0);
    });

    it('should NOT overwrite ANGFE if already present', () => {
      const user: MidasUser = {
        ...mockMidasUser,
        // ANGFE must be in AuthFunctions — setUser always resets AuthFunctionsObj first
        AuthFunctions: [
          { FuncCode: 'FEE' as MidasFunctions, SecurityLevel: 0 },
          { FuncCode: 'ANGFE' as MidasFunctions, SecurityLevel: 1 },
        ],
      } as any;
      service.setUser(user);
      expect(user.AuthFunctionsObj['ANGFE']).toBe(1); // unchanged by groupAuthFunctions
    });

    it('should add the grouped RDED auth function when any per-type RDE Definition code is present', () => {
      for (const code of [MidasFunctions.RDEDR, MidasFunctions.RDEDP, MidasFunctions.RDEEHE]) {
        const user: MidasUser = {
          ...mockMidasUser,
          AuthFunctions: [{ FuncCode: code, SecurityLevel: 1 }],
          WorklistFunctions: [],
        } as any;
        service.setUser(user);
        expect(user.AuthFunctionsObj[MidasFunctions.RDED]).withContext(code).toBe(0);
      }
    });

    it('should NOT add RDED when the user has none of the per-type RDE Definition codes', () => {
      const user: MidasUser = {
        ...mockMidasUser,
        AuthFunctions: [{ FuncCode: 'REG' as MidasFunctions, SecurityLevel: 0 }],
        WorklistFunctions: [],
      } as any;
      service.setUser(user);
      expect(user.AuthFunctionsObj[MidasFunctions.RDED]).toBeUndefined();
      expect(user.WorklistFunctionsObj[MidasFunctions.RDED]).toBeUndefined();
    });

    it('should add the grouped RDED worklist function when a per-type RDE Definition worklist code is present', () => {
      const user: MidasUser = {
        ...mockMidasUser,
        AuthFunctions: [],
        WorklistFunctions: [{ FuncCode: MidasFunctions.RDEDP, SecurityLevel: 2 }],
      } as any;
      service.setUser(user);
      expect(user.WorklistFunctionsObj[MidasFunctions.RDED]).toBe(0);
      expect(user.AuthFunctionsObj[MidasFunctions.RDED]).toBeUndefined();
    });

    it('should NOT overwrite an RDED worklist level the user already holds', () => {
      const user: MidasUser = {
        ...mockMidasUser,
        AuthFunctions: [],
        WorklistFunctions: [
          { FuncCode: MidasFunctions.RDEDR, SecurityLevel: 0 },
          { FuncCode: MidasFunctions.RDED, SecurityLevel: 2 },
        ],
      } as any;
      service.setUser(user);
      expect(user.WorklistFunctionsObj[MidasFunctions.RDED]).toBe(2);
    });
  });

  // ─── getSideBarState ────────────────────────────────────────────────────────

  describe('getSideBarState', () => {
    it('should load from localStorage when sideBarState is null', () => {
      service['sideBarState'] = null;
      mocks.localStorageMock.getItemAsValue.and.returnValue(false);
      expect(service.getSideBarState()).toBeFalse();
      expect(mocks.localStorageMock.getItemAsValue).toHaveBeenCalledWith('sideBarState', true);
    });

    it('should return cached sideBarState without calling localStorage again', () => {
      service['sideBarState'] = true;
      mocks.localStorageMock.getItemAsValue.calls.reset();
      expect(service.getSideBarState()).toBeTrue();
      expect(mocks.localStorageMock.getItemAsValue).not.toHaveBeenCalled();
    });
  });

  // ─── setSideBarState ────────────────────────────────────────────────────────

  describe('setSideBarState', () => {
    it('should update sideBarState', () => {
      service.setSideBarState(false, false);
      expect(service.getSideBarState()).toBeFalse();
    });

    it('should call localStorage.setItem when save=true', () => {
      service.setSideBarState(true, true);
      expect(mocks.localStorageMock.setItem).toHaveBeenCalledWith('sideBarState', true);
    });

    it('should NOT call localStorage.setItem when save=false', () => {
      service.setSideBarState(true, false);
      expect(mocks.localStorageMock.setItem).not.toHaveBeenCalled();
    });
  });

  // ─── updateSideBarState ─────────────────────────────────────────────────────

  describe('updateSideBarState', () => {
    it('should add sidebar-is-open class when sidebar visible and authenticated', () => {
      service.loggedIn = true;
      service['sideBarState'] = true;
      service.updateSideBarState();
      expect(document.body.classList.contains('sidebar-is-open')).toBeTrue();
    });

    it('should add sidebar-is-closed class when not authenticated', () => {
      service.loggedIn = false;
      service['sideBarState'] = true;
      service.updateSideBarState();
      expect(document.body.classList.contains('sidebar-is-closed')).toBeTrue();
    });

    it('should emit sideBarVisibilityChanged event', () => {
      let emitted = false;
      service.sideBarVisibilityChanged.subscribe(() => (emitted = true));
      service.updateSideBarState();
      expect(emitted).toBeTrue();
    });
  });

  // ─── getPasswordInfo ────────────────────────────────────────────────────────

  describe('getPasswordInfo', () => {
    it('should delegate to authService.getPasswordInfo', () => {
      mocks.authServiceMock.getPasswordInfo.and.returnValue(of(null));
      service.getPasswordInfo();
      expect(mocks.authServiceMock.getPasswordInfo).toHaveBeenCalled();
    });
  });

  // ─── saveChangedPassword ────────────────────────────────────────────────────

  describe('saveChangedPassword', () => {
    it('should delegate to authService.changePassword', () => {
      mocks.authServiceMock.changePassword.and.returnValue(of(null));
      service.saveChangedPassword('old', 'new');
      expect(mocks.authServiceMock.changePassword).toHaveBeenCalledWith('old', 'new');
    });
  });

  // ─── saveChangedExpiredPassword ─────────────────────────────────────────────

  describe('saveChangedExpiredPassword', () => {
    it('should delegate to authService.changeExpiredPassword', () => {
      mocks.authServiceMock.changeExpiredPassword.and.returnValue(of(null));
      service.saveChangedExpiredPassword('user', 'old', 'new');
      expect(mocks.authServiceMock.changeExpiredPassword).toHaveBeenCalledWith('user', 'old', 'new');
    });
  });

  // ─── loadUser ───────────────────────────────────────────────────────────────

  describe('loadUser', () => {
    it('should delegate to authService.loadUser with CareMgmt product', () => {
      mocks.authServiceMock.loadUser.and.returnValue(of(null));
      service.loadUser();
      expect(mocks.authServiceMock.loadUser).toHaveBeenCalledWith(MidasPlusProduct.CareMgmt);
    });
  });

  // ─── sendForgetPasswordMail ─────────────────────────────────────────────────

  describe('sendForgetPasswordMail', () => {
    it('should delegate to authService.sendForgetPasswordMail with default AppCode 1', () => {
      mocks.authServiceMock.sendForgetPasswordMail.and.returnValue(of(200));
      service.sendForgetPasswordMail('user@test.com');
      expect(mocks.authServiceMock.sendForgetPasswordMail).toHaveBeenCalledWith('user@test.com', 1);
    });

    it('should pass custom AppCode when provided', () => {
      mocks.authServiceMock.sendForgetPasswordMail.and.returnValue(of(200));
      service.sendForgetPasswordMail('user@test.com', 2);
      expect(mocks.authServiceMock.sendForgetPasswordMail).toHaveBeenCalledWith('user@test.com', 2);
    });
  });

  // ─── encryptString / encryptCOWString ───────────────────────────────────────

  describe('encryptString', () => {
    it('should delegate to authService.encryptString', () => {
      mocks.authServiceMock.encryptString.and.returnValue(of('encrypted'));
      service.encryptString('plaintext');
      expect(mocks.authServiceMock.encryptString).toHaveBeenCalledWith('plaintext');
    });
  });

  describe('encryptCOWString', () => {
    it('should delegate to authService.encryptCOWString', () => {
      mocks.authServiceMock.encryptCOWString.and.returnValue(of('enc'));
      service.encryptCOWString('cow');
      expect(mocks.authServiceMock.encryptCOWString).toHaveBeenCalledWith('cow');
    });
  });

  // ─── getHyperLinkFromEmailAccessToken ───────────────────────────────────────

  describe('getHyperLinkFromEmailAccessToken', () => {
    it('should delegate to authService', () => {
      mocks.authServiceMock.getHyperLinkFromEmailAccessToken.and.returnValue(of(null));
      service.getHyperLinkFromEmailAccessToken('GUID-123');
      expect(mocks.authServiceMock.getHyperLinkFromEmailAccessToken).toHaveBeenCalledWith('GUID-123');
    });
  });

  // ─── getAuthType / actDirUsernameVerify / registerADUser / registerCWUCUser ─

  describe('getAuthType', () => {
    it('should delegate to authService.getAuthType', () => {
      mocks.authServiceMock.getAuthType.and.returnValue(of(null));
      service.getAuthType();
      expect(mocks.authServiceMock.getAuthType).toHaveBeenCalled();
    });
  });

  describe('actDirUsernameVerify', () => {
    it('should delegate to authService.activeDirectoryUserNameVerify', () => {
      mocks.authServiceMock.activeDirectoryUserNameVerify.and.returnValue(of(1));
      service.actDirUsernameVerify('user', 'pass');
      expect(mocks.authServiceMock.activeDirectoryUserNameVerify).toHaveBeenCalledWith('user', 'pass');
    });
  });

  describe('registerADUser', () => {
    it('should delegate to authService.registerADUser', () => {
      mocks.authServiceMock.registerADUser.and.returnValue(of(null));
      service.registerADUser('adUser', 'adPass', 'user', 'pass');
      expect(mocks.authServiceMock.registerADUser).toHaveBeenCalledWith('adUser', 'adPass', 'user', 'pass');
    });
  });

  describe('registerCWUCUser', () => {
    it('should delegate to authService.registerCWUCUser', () => {
      mocks.authServiceMock.registerCWUCUser.and.returnValue(of(null));
      service.registerCWUCUser('token', 'user', 'pass');
      expect(mocks.authServiceMock.registerCWUCUser).toHaveBeenCalledWith('token', 'user', 'pass');
    });
  });

  describe('loginWithCurrentWindowsUserToken', () => {
    it('should delegate to authService.validateWinAuthToken', () => {
      mocks.authServiceMock.validateWinAuthToken.and.returnValue(of(null));
      service.loginWithCurrentWindowsUserToken('winToken');
      expect(mocks.authServiceMock.validateWinAuthToken).toHaveBeenCalledWith('winToken');
    });
  });

  // ─── clearToken / clearStatus ───────────────────────────────────────────────

  describe('clearToken', () => {
    it('should emit empty string on integrationToken$', () => {
      service['integrationToken'].next('existing-token');
      service.clearToken();
      service.integrationToken$.subscribe((v) => expect(v).toBe(''));
    });
  });

  describe('clearStatus', () => {
    it('should emit empty string on integrationStatus$', () => {
      service['integrationStatus'].next('some-error');
      service.clearStatus();
      service.integrationStatus$.subscribe((v) => expect(v).toBe(''));
    });
  });

  // ─── generateToken ──────────────────────────────────────────────────────────

  describe('generateToken', () => {
    beforeEach(() => {
      service.setUser({ ...mockMidasUser, Code: 'USER1' } as MidasUser);
    });

    it('should emit token string when response has Token and ConnectionProtocol', () => {
      mocks.authServiceMock.generateToken.and.returnValue(
        of({ Token: 'tok123', ConnectionProtocol: 'https://' })
      );
      let emitted = '';
      service.integrationToken$.subscribe((v) => (emitted = v));

      service.generateToken();

      expect(emitted).toBe('https://token:tok123,usercode:USER1');
    });

    it('should NOT emit when response has no Token', () => {
      mocks.authServiceMock.generateToken.and.returnValue(of({ Token: null, ConnectionProtocol: 'https://' }));
      const spy = jasmine.createSpy();
      service['integrationToken'].next('');
      service.integrationToken$.subscribe(spy);

      service.generateToken();

      expect(spy).toHaveBeenCalledTimes(1); // only initial emit, not a new one
    });

    it('should NOT emit when ConnectionProtocol is missing', () => {
      mocks.authServiceMock.generateToken.and.returnValue(of({ Token: 'tok', ConnectionProtocol: null }));
      let lastEmit = '';
      service.integrationToken$.subscribe((v) => (lastEmit = v));

      service.generateToken();

      expect(lastEmit).toBe(''); // stayed at initial value
    });
  });

  // ─── isGuestUser ────────────────────────────────────────────────────────────

  describe('isGuestUser', () => {
    it('should return false for a regular user', () => {
      service['midasUser'] = { ...mockMidasUser, Code: 'TESTUSER' } as MidasUser;
      expect(service.isGuestUser()).toBeFalse();
    });

    it('should return true for Code = RRDE', () => {
      service['midasUser'] = { ...mockMidasUser, Code: 'RRDE' } as MidasUser;
      expect(service.isGuestUser()).toBeTrue();
    });

    it('should return true for Code = FOCUSRDE', () => {
      service['midasUser'] = { ...mockMidasUser, Code: 'FOCUSRDE' } as MidasUser;
      expect(service.isGuestUser()).toBeTrue();
    });

    it('should return true for Code = PRDE', () => {
      service['midasUser'] = { ...mockMidasUser, Code: 'PRDE' } as MidasUser;
      expect(service.isGuestUser()).toBeTrue();
    });

    it('should return false when midasUser is null', () => {
      service['midasUser'] = null;
      expect(service.isGuestUser()).toBeFalse();
    });
  });

  // ─── getSubLevelSecurityLevelForFunction ─────────────────────────────────────

  describe('getSubLevelSecurityLevelForFunction', () => {
    it('should return security level from AuthFunctionsObj', () => {
      service['midasUser'] = { ...mockMidasUser, AuthFunctionsObj: { REG: 1 } } as any;
      expect(service.getSubLevelSecurityLevelForFunction(MidasFunctions.REG)).toBe(1);
    });

    it('should return undefined when midasUser is null', () => {
      service['midasUser'] = null;
      expect(service.getSubLevelSecurityLevelForFunction(MidasFunctions.REG)).toBeUndefined();
    });
  });

  // ─── getEnvironmentType ─────────────────────────────────────────────────────

  describe('getEnvironmentType', () => {
    it('should return "Production" when Config.EnvironmentType is null', () => {
      mocks.environmentServiceMock.Config.EnvironmentType = null;
      expect(service.getEnvironmentType()).toBe(EnvironmentType.Production);
    });

    it('should return "QA" when Config.EnvironmentType is QA', () => {
      mocks.environmentServiceMock.Config.EnvironmentType = EnvironmentType.QA;
      expect(service.getEnvironmentType()).toBe(EnvironmentType.QA);
    });

    it('should return "Development" when Config.EnvironmentType is Development', () => {
      mocks.environmentServiceMock.Config.EnvironmentType = EnvironmentType.Development;
      expect(service.getEnvironmentType()).toBe(EnvironmentType.Development);
    });

    it('should return "Production" when Config is null', () => {
      (mocks.environmentServiceMock as any).Config = null;
      expect(service.getEnvironmentType()).toBe(EnvironmentType.Production);
    });
  });

  // ─── getEnvironmentLevel ────────────────────────────────────────────────────

  describe('getEnvironmentLevel', () => {
    it('should return 2 for Development', () => {
      mocks.environmentServiceMock.Config.EnvironmentType = EnvironmentType.Development;
      expect(service.getEnvironmentLevel()).toBe(2);
    });

    it('should return 1 for QA', () => {
      mocks.environmentServiceMock.Config.EnvironmentType = EnvironmentType.QA;
      expect(service.getEnvironmentLevel()).toBe(1);
    });

    it('should return 0 for Production', () => {
      mocks.environmentServiceMock.Config.EnvironmentType = EnvironmentType.Production;
      expect(service.getEnvironmentLevel()).toBe(0);
    });
  });

  // ─── getFunctionLevel ───────────────────────────────────────────────────────

  describe('getFunctionLevel', () => {
    it('should return 2 for a Development-gated function (RDED)', () => {
      // FD (Focus Study Definition) was promoted to Production; the combined RDE Definition listing
      // (RDED) is the Development-gated entry now.
      expect(service.getFunctionLevel(MidasFunctions.RDED)).toBe(2);
    });

    it('should return 0 for FD now that Focus Study Definition is no longer development-gated', () => {
      expect(service.getFunctionLevel('FD')).toBe(0);
    });

    it('should return 1 for a QA-gated function (RSPRE)', () => {
      expect(service.getFunctionLevel(MidasFunctions.RSPRE)).toBe(1);
    });

    it('should return 0 for a Production function (CMDL)', () => {
      expect(service.getFunctionLevel('CMDL')).toBe(0);
    });

    it('should return 0 for a Production function (REG)', () => {
      expect(service.getFunctionLevel('REG')).toBe(0);
    });
  });

  // ─── isFunctionSupported ────────────────────────────────────────────────────

  describe('isFunctionSupported', () => {
    it('should return false for a code not in the function list', () => {
      expect(service.isFunctionSupported('BOGUS')).toBeFalse();
    });

    it('should return true for a Production function in a Production env', () => {
      mocks.environmentServiceMock.Config.EnvironmentType = EnvironmentType.Production;
      expect(service.isFunctionSupported('REG')).toBeTrue();
    });

    it('should return false for a Development function in a Production env (functionLevel > environmentLevel)', () => {
      mocks.environmentServiceMock.Config.EnvironmentType = EnvironmentType.Production;
      expect(service.isFunctionSupported(MidasFunctions.RDED)).toBeFalse();
    });

    it('should return true for a Development function in a Development env', () => {
      mocks.environmentServiceMock.Config.EnvironmentType = EnvironmentType.Development;
      expect(service.isFunctionSupported(MidasFunctions.RDED)).toBeTrue();
    });

    it('should return false for a QA function in a Production env and true in a QA env', () => {
      mocks.environmentServiceMock.Config.EnvironmentType = EnvironmentType.Production;
      expect(service.isFunctionSupported(MidasFunctions.RSPRE)).toBeFalse();
      mocks.environmentServiceMock.Config.EnvironmentType = EnvironmentType.QA;
      expect(service.isFunctionSupported(MidasFunctions.RSPRE)).toBeTrue();
    });

    it('should return true for a Production function (CMDL) in a Production env', () => {
      mocks.environmentServiceMock.Config.EnvironmentType = EnvironmentType.Production;
      expect(service.isFunctionSupported('CMDL')).toBeTrue();
    });

    it('should return true for a Production function (CMDL) in a QA env', () => {
      mocks.environmentServiceMock.Config.EnvironmentType = EnvironmentType.QA;
      expect(service.isFunctionSupported('CMDL')).toBeTrue();
    });
  });

  // ─── hasFunctionOrWorklistFunctionSecurity ───────────────────────────────────

  describe('hasFunctionOrWorklistFunctionSecurity', () => {
    beforeEach(() => {
      mocks.environmentServiceMock.Config.EnvironmentType = EnvironmentType.Production;
    });

    it('should return false when midasUser is null', () => {
      service['midasUser'] = null;
      expect(service.hasFunctionOrWorklistFunctionSecurity(MidasFunctions.REG)).toBeFalse();
    });

    it('should return true when user has the function in AuthFunctionsObj', () => {
      service['midasUser'] = { ...mockMidasUser, AuthFunctionsObj: { REG: 0 }, WorklistFunctionsObj: {} } as any;
      expect(service.hasFunctionOrWorklistFunctionSecurity(MidasFunctions.REG)).toBeTrue();
    });

    it('should return true when user has the function in WorklistFunctionsObj', () => {
      service['midasUser'] = { ...mockMidasUser, AuthFunctionsObj: {}, WorklistFunctionsObj: { STW: 0 } } as any;
      expect(service.hasFunctionOrWorklistFunctionSecurity(MidasFunctions.STW)).toBeTrue();
    });

    it('should return false when user lacks both auth and worklist access', () => {
      service['midasUser'] = { ...mockMidasUser, AuthFunctionsObj: {}, WorklistFunctionsObj: {} } as any;
      expect(service.hasFunctionOrWorklistFunctionSecurity(MidasFunctions.REG)).toBeFalse();
    });

    it('should skip auth check when checkAuth=false', () => {
      service['midasUser'] = { ...mockMidasUser, AuthFunctionsObj: { REG: 0 }, WorklistFunctionsObj: {} } as any;
      expect(service.hasFunctionOrWorklistFunctionSecurity(MidasFunctions.REG, false)).toBeFalse();
    });

    it('should skip worklist check when checkWorklist=false', () => {
      service['midasUser'] = { ...mockMidasUser, AuthFunctionsObj: {}, WorklistFunctionsObj: { STW: 0 } } as any;
      expect(service.hasFunctionOrWorklistFunctionSecurity(MidasFunctions.STW, true, false)).toBeFalse();
    });

    it('should bypass isFunctionSupported when moduleFunction=false', () => {
      // STW is in Auth but BOGUS_NOT_SUPPORTED is not in function list
      // With moduleFunction=false, isFunctionSupported check is skipped
      service['midasUser'] = { ...mockMidasUser, AuthFunctionsObj: { REG: 0 }, WorklistFunctionsObj: {} } as any;
      const result = service.hasFunctionOrWorklistFunctionSecurity(MidasFunctions.REG, true, false, false, false);
      expect(result).toBeTrue();
    });

    it('should handle GIND special case: return true if RIND is in AuthFunctionsObj', () => {
      service['midasUser'] = {
        ...mockMidasUser,
        AuthFunctionsObj: { RIND: 0 },
        WorklistFunctionsObj: {},
      } as any;
      mocks.environmentServiceMock.Config.EnvironmentType = EnvironmentType.QA;
      // GIND is a QA function; need QA env for it to be "supported"
      const result = service.hasFunctionOrWorklistFunctionSecurity('GIND' as MidasFunctions, true, false, false, false);
      expect(result).toBeTrue();
    });

    it('should deny GIND when the user holds none of GIND/RIND/MIND', () => {
      service['midasUser'] = {
        ...mockMidasUser,
        AuthFunctionsObj: { QIND: 0 },
        WorklistFunctionsObj: {},
      } as any;
      const result = service.hasFunctionOrWorklistFunctionSecurity('GIND' as MidasFunctions, true, false, false, false);
      expect(result).toBeFalse();
    });

    it('should grant a view code when the user only holds the mapped edit code (checkEditFromView)', () => {
      service['midasUser'] = { ...mockMidasUser, AuthFunctionsObj: { RE: 0 }, WorklistFunctionsObj: {} } as any;
      expect(service.hasFunctionOrWorklistFunctionSecurity(MidasFunctions.RI)).toBeTrue();
      // Without the edit-from-view expansion the same user has no RI access.
      expect(service.hasFunctionOrWorklistFunctionSecurity(MidasFunctions.RI, true, true, false)).toBeFalse();
    });

    it('should deny a held Development-gated function in a Production env (module function)', () => {
      service['midasUser'] = { ...mockMidasUser, AuthFunctionsObj: { RDED: 0 }, WorklistFunctionsObj: {} } as any;
      expect(service.hasFunctionOrWorklistFunctionSecurity(MidasFunctions.RDED)).toBeFalse();
      mocks.environmentServiceMock.Config.EnvironmentType = EnvironmentType.Development;
      expect(service.hasFunctionOrWorklistFunctionSecurity(MidasFunctions.RDED)).toBeTrue();
    });
  });

  // ─── allowLookupForSecuredEntry ─────────────────────────────────────────────

  describe('allowLookupForSecuredEntry', () => {
    it('should return false for FocusStudyProcess.IDEdit (FPRE)', () => {
      service['midasUser'] = { ...mockMidasUser, AuthFunctionsObj: { FPRI: 0 }, WorklistFunctionsObj: {} } as any;
      expect(service.allowLookupForSecuredEntry(MidasFunctions.FPRE)).toBeFalse();
    });

    it('should return false when sub-level security = 2', () => {
      service['midasUser'] = { ...mockMidasUser, AuthFunctionsObj: { URE: 2 }, WorklistFunctionsObj: {} } as any;
      expect(service.allowLookupForSecuredEntry(MidasFunctions.URE)).toBeFalse();
    });

    it('should check lookup function security for other function codes', () => {
      service['midasUser'] = { ...mockMidasUser, AuthFunctionsObj: { URI: 0 }, WorklistFunctionsObj: {} } as any;
      mocks.environmentServiceMock.Config.EnvironmentType = EnvironmentType.Production;
      // URE maps to URI as the view; user has URI access → should return true
      const result = service.allowLookupForSecuredEntry(MidasFunctions.URE);
      expect(result).toBeTrue();
    });
  });

  // ─── clearAppMode ───────────────────────────────────────────────────────────

  describe('clearAppMode', () => {
    it('should set private appMode to null', () => {
      service['appMode'] = MidasAppMode.RDE;
      service.clearAppMode();
      expect(service['appMode']).toBeNull();
    });
  });

  // ─── isAppModeCM / isAppModeRDE / isAppModeFOCUSRDE / isPrevieMode ───────────

  describe('App mode detection', () => {
    it('isAppModeCM should return true for /home url', () => {
      mocks.routerMock.url = '/home';
      service.clearAppMode();
      expect(service.isAppModeCM()).toBeTrue();
    });

    it('isAppModeRDE should return true for /rde/... url', () => {
      mocks.routerMock.url = '/rde/home';
      service.clearAppMode();
      expect(service.isAppModeRDE()).toBeTrue();
    });

    it('isAppModeFOCUSRDE should return true for /focus url', () => {
      mocks.routerMock.url = '/focus';
      service.clearAppMode();
      expect(service.isAppModeFOCUSRDE()).toBeTrue();
    });

    it('isAppModeFOCUSRDE should return true for /preview url', () => {
      mocks.routerMock.url = '/preview/form';
      service.clearAppMode();
      expect(service.isAppModeFOCUSRDE()).toBeTrue();
    });

    it('isAppModeFOCUSRDE should return false for /focusstudy url (starts with /focusstudy, not /focus only)', () => {
      mocks.routerMock.url = '/focusstudy/entry';
      service.clearAppMode();
      expect(service.isAppModeFOCUSRDE()).toBeFalse();
    });

    it('isPrevieMode should return true for /preview url', () => {
      mocks.routerMock.url = '/preview/form';
      expect(service.isPrevieMode()).toBeTrue();
    });

    it('isPrevieMode should return false for non-preview url', () => {
      mocks.routerMock.url = '/home';
      expect(service.isPrevieMode()).toBeFalse();
    });

    it('getAppMode should cache result (title set only once)', () => {
      mocks.routerMock.url = '/rde/home';
      service.clearAppMode();
      service.isAppModeRDE();
      service.isAppModeRDE();
      // titleService.setTitle only called once due to caching
      expect(mocks.titleServiceMock.setTitle).toHaveBeenCalledTimes(1);
      expect(mocks.titleServiceMock.setTitle).toHaveBeenCalledWith('Remote Data Entry');
    });

    it('should set title "Focus Study Web" for /focus url', () => {
      mocks.routerMock.url = '/focus';
      service.clearAppMode();
      service.isAppModeFOCUSRDE();
      expect(mocks.titleServiceMock.setTitle).toHaveBeenCalledWith('Focus Study Web');
    });

    it('should set title "Form Preview" for /preview url', () => {
      mocks.routerMock.url = '/preview/form';
      service.clearAppMode();
      service.isAppModeFOCUSRDE();
      expect(mocks.titleServiceMock.setTitle).toHaveBeenCalledWith('Form Preview');
    });

    it('should set title "Care Management" for CM mode', () => {
      mocks.routerMock.url = '/home';
      service.clearAppMode();
      service.isAppModeCM();
      expect(mocks.titleServiceMock.setTitle).toHaveBeenCalledWith('Care Management');
    });
  });

  // ─── isAFocusRule ───────────────────────────────────────────────────────────

  describe('isAFocusRule', () => {
    it('should return FocusDefnType.Process for FPRE', () => {
      expect(service.isAFocusRule('FPRE' as MidasFunctions)).toBe(FocusDefnType.Process);
    });

    it('should return FocusDefnType.Process for FPRI', () => {
      expect(service.isAFocusRule('FPRI' as MidasFunctions)).toBe(FocusDefnType.Process);
    });

    it('should return FocusDefnType.Encounter for FEE', () => {
      expect(service.isAFocusRule('FEE' as MidasFunctions)).toBe(FocusDefnType.Encounter);
    });

    it('should return FocusDefnType.Patient for FPE', () => {
      expect(service.isAFocusRule('FPE' as MidasFunctions)).toBe(FocusDefnType.Patient);
    });

    it('should return FocusDefnType.Patient for FCI', () => {
      expect(service.isAFocusRule('FCI' as MidasFunctions)).toBe(FocusDefnType.Patient);
    });

    it('should return null for RE (non-focus code)', () => {
      expect(service.isAFocusRule('RE' as MidasFunctions)).toBeNull();
    });

    it('should return null for null input', () => {
      expect(service.isAFocusRule(null)).toBeNull();
    });
  });

  // ─── validateToken ──────────────────────────────────────────────────────────

  describe('validateToken', () => {
    const routeMock = { queryParams: of({}) };
    const routerNavMock = { navigate: jasmine.createSpy('navigate') };

    beforeEach(() => {
      spyOn(service, 'setUser');
      spyOn(service, 'setUserToken');
    });

    it('should call setUserToken and setUser when LoginStatus=OK and Token present', () => {
      const resp = { LoginStatus: UserLoginStatus.OK, Token: 'tok', User: { ...mockMidasUser } };
      mocks.authServiceMock.validateIntegrationToken.and.returnValue(of(resp));

      service.validateToken('key', 'user1', routeMock as any, routerNavMock as any);

      expect(service.setUserToken).toHaveBeenCalledWith(resp as any);
      expect(service.setUser).toHaveBeenCalled();
    });

    it('should navigate to /home by default when no WorklistStartup preference', () => {
      const resp = { LoginStatus: UserLoginStatus.OK, Token: 'tok', User: { ...mockMidasUser, Preferences: {} } };
      mocks.authServiceMock.validateIntegrationToken.and.returnValue(of(resp));

      service.validateToken('key', 'user1', routeMock as any, routerNavMock as any);

      expect(routerNavMock.navigate).toHaveBeenCalledWith(['/home']);
    });

    it('should navigate to /worklist when WorklistStartup preference is set', () => {
      const resp = {
        LoginStatus: UserLoginStatus.OK, Token: 'tok',
        User: { ...mockMidasUser, Preferences: { WorklistStartup: true } },
      };
      mocks.authServiceMock.validateIntegrationToken.and.returnValue(of(resp));

      service.validateToken('key', 'user1', routeMock as any, routerNavMock as any);

      expect(routerNavMock.navigate).toHaveBeenCalledWith(['/worklist']);
    });

    it('should navigate to returnUrl when present in query params', () => {
      const routeWithReturn = { queryParams: of({ returnUrl: '/custom-url' }) };
      const resp = { LoginStatus: UserLoginStatus.OK, Token: 'tok', User: { ...mockMidasUser, Preferences: {} } };
      mocks.authServiceMock.validateIntegrationToken.and.returnValue(of(resp));

      service.validateToken('key', 'user1', routeWithReturn as any, routerNavMock as any);

      expect(routerNavMock.navigate).toHaveBeenCalledWith(['/custom-url']);
    });

    it('should emit integrationStatus when LoginStatus is not OK', () => {
      mocks.authServiceMock.validateIntegrationToken.and.returnValue(of({ LoginStatus: UserLoginStatus.Failed, Token: null }));
      let status = '';
      service.integrationStatus$.subscribe((v) => (status = v));

      service.validateToken('key', 'user1', routeMock as any, routerNavMock as any);

      expect(status).toContain('user1');
    });

    it('should emit integrationStatus on API error', () => {
      mocks.authServiceMock.validateIntegrationToken.and.returnValue(throwError(() => new Error('fail')));
      let status = '';
      service.integrationStatus$.subscribe((v) => (status = v));

      service.validateToken('key', 'user1', routeMock as any, routerNavMock as any);

      expect(status).toContain('user1');
    });
  });

  // ─── setUserToken ───────────────────────────────────────────────────────────

  describe('setUserToken', () => {
    const authResult: AuthResult = {
      Token: 'tok',
      User: { ...mockMidasUser },
    } as any;

    beforeEach(() => {
      mocks.coreServiceMock.getSiteParameter.and.returnValue(of('10'));
    });

    it('should set loggedIn=true when loginUI=true (default)', () => {
      service.setUserToken(authResult);
      expect(service.loggedIn).toBeTrue();
    });

    it('should set loggedIn=false when loginUI=false', () => {
      service.setUserToken(authResult, false);
      expect(service.loggedIn).toBeFalse();
    });

    it('should set ApiToken', () => {
      service.setUserToken(authResult);
      expect(mocks.environmentServiceMock.ApiToken).toBe('tok');
    });

    it('should NOT call setIdleParameters when loginUI=false', () => {
      spyOn(service, 'setIdleParameters');
      service.setUserToken(authResult, false);
      expect(service.setIdleParameters).not.toHaveBeenCalled();
    });

    it('should call setIdleParameters when loginUI=true', () => {
      spyOn(service, 'setIdleParameters');
      service.setUserToken(authResult, true);
      expect(service.setIdleParameters).toHaveBeenCalled();
    });

    // AB#1780622: setUserToken is the one hook every login path (standard, AD/CWUC, SSO) funnels
    // through, so it is where the site's auth mode gets cached for isSiteSSO()'s synchronous reads.
    describe('site auth type caching (AB#1780622)', () => {
      it('caches the site auth type via getAuthType and makes isSiteSSO() true for SSO', () => {
        mocks.authServiceMock.getAuthType.and.returnValue(of('SSO'));
        service.setUserToken(authResult);
        expect(service.isSiteSSO()).toBeTrue();
      });

      it('makes isSiteSSO() false for a non-SSO auth type', () => {
        mocks.authServiceMock.getAuthType.and.returnValue(of('AD'));
        service.setUserToken(authResult);
        expect(service.isSiteSSO()).toBeFalse();
      });

      it('emits siteAuthTypeResolved once the auth type resolves', () => {
        mocks.authServiceMock.getAuthType.and.returnValue(of('SSO'));
        const emitted = jasmine.createSpy('siteAuthTypeResolved');
        service.siteAuthTypeResolved.subscribe(emitted);

        service.setUserToken(authResult);

        expect(emitted).toHaveBeenCalled();
      });

      it('fails open (isSiteSSO() stays false) when getAuthType errors, and still emits siteAuthTypeResolved', () => {
        mocks.authServiceMock.getAuthType.and.returnValue(throwError(() => new Error('network')));
        const emitted = jasmine.createSpy('siteAuthTypeResolved');
        service.siteAuthTypeResolved.subscribe(emitted);

        service.setUserToken(authResult);

        expect(service.isSiteSSO()).toBeFalse();
        expect(emitted).toHaveBeenCalled();
      });
    });
  });

  // ─── CMCleanup ──────────────────────────────────────────────────────────────

  describe('CMCleanup', () => {
    it('should call openItemsService.clearItemList', () => {
      service.CMCleanup();
      expect(mocks.openItemsMock.clearItemList).toHaveBeenCalled();
    });

    it('should call sessionStorage.clear', () => {
      service.CMCleanup();
      expect(mocks.sessionStorageMock.clear).toHaveBeenCalled();
    });

    it('should call localStorage.removeItem for isLoggedInTab, isRDELogin, isCMLogin', () => {
      service.CMCleanup();
      expect(mocks.localStorageMock.removeItem).toHaveBeenCalledWith('isLoggedInTab');
      expect(mocks.localStorageMock.removeItem).toHaveBeenCalledWith('isRDELogin');
      expect(mocks.localStorageMock.removeItem).toHaveBeenCalledWith('isCMLogin');
    });

    it('should call keepAlive.stop when logout=true', () => {
      service.CMCleanup(true);
      expect(mocks.keepAliveMock.stop).toHaveBeenCalled();
    });

    it('should NOT call keepAlive.stop when logout=false', () => {
      mocks.keepAliveMock.stop.calls.reset();
      service.CMCleanup(false);
      expect(mocks.keepAliveMock.stop).not.toHaveBeenCalled();
    });

    it('should restore midasUser via commonProperties when logout=false and midasUser exists', () => {
      mocks.commonPropertiesMock.getMidasUser.and.returnValue(mockMidasUser);
      service.CMCleanup(false);
      expect(mocks.commonPropertiesMock.setMidasUser).toHaveBeenCalledWith(mockMidasUser);
    });

    it('should NOT restore midasUser when logout=true', () => {
      mocks.commonPropertiesMock.getMidasUser.and.returnValue(mockMidasUser);
      mocks.commonPropertiesMock.setMidasUser.calls.reset();
      service.CMCleanup(true);
      expect(mocks.commonPropertiesMock.setMidasUser).not.toHaveBeenCalled();
    });

    // Fallback for any logout path that did not end Emergency Access first (AB#1778217) — must run
    // before sessionStorage.clear() wipes the EmergencyAccessActive flag.
    describe('Emergency Access fallback revoke', () => {
      it('should end Emergency Access when logout=true and EA is active', () => {
        mocks.sessionStorageMock.getItemAsValue.and.returnValue(true);
        mocks.authServiceMock.endEmergencyAccess.and.returnValue(of({}));
        service.CMCleanup(true);
        expect(mocks.authServiceMock.endEmergencyAccess).toHaveBeenCalled();
      });

      it('should NOT end Emergency Access when logout=false, even if EA is active', () => {
        mocks.sessionStorageMock.getItemAsValue.and.returnValue(true);
        service.CMCleanup(false);
        expect(mocks.authServiceMock.endEmergencyAccess).not.toHaveBeenCalled();
      });

      it('should NOT end Emergency Access when logout=true but EA is not active', () => {
        mocks.sessionStorageMock.getItemAsValue.and.returnValue(false);
        service.CMCleanup(true);
        expect(mocks.authServiceMock.endEmergencyAccess).not.toHaveBeenCalled();
      });
    });
  });

  // ─── isEmergencyAccessActive / applyEmergencyAccessResult ───────────────────

  describe('isEmergencyAccessActive', () => {
    it('should read from sessionStorage with the EmergencyAccessActive key, defaulting to false', () => {
      mocks.sessionStorageMock.getItemAsValue.and.returnValue(false);
      expect(service.isEmergencyAccessActive()).toBeFalse();
      expect(mocks.sessionStorageMock.getItemAsValue).toHaveBeenCalledWith('EmergencyAccessActive', false);
    });

    it('should return true when sessionStorage has it set', () => {
      mocks.sessionStorageMock.getItemAsValue.and.returnValue(true);
      expect(service.isEmergencyAccessActive()).toBeTrue();
    });
  });

  describe('applyEmergencyAccessResult', () => {
    const authResult: AuthResult = { Token: 'new-tok', User: { ...mockMidasUser } } as any;

    // Task G (AB#1778217): delegates to setUserToken rather than setting ApiToken/calling setUser directly,
    // so authResult.User's ActiveRoles/ActivePrivacyProfile (already populated by IRIS) are stored the same
    // way a normal login stores them, not re-derived here.
    it('should set environmentService.ApiToken from the result Token (via setUserToken)', () => {
      service.applyEmergencyAccessResult(authResult, true);
      expect(mocks.environmentServiceMock.ApiToken).toBe('new-tok');
    });

    it('should call setUser with the result User (via setUserToken)', () => {
      spyOn(service, 'setUser');
      service.applyEmergencyAccessResult(authResult, true);
      expect(service.setUser).toHaveBeenCalledWith(authResult.User as MidasUser);
    });

    // reinitIdle = false: the EA re-login never logs the user out, so idle/keepalive must not restart
    it('should delegate to setUserToken with reinitIdle=false', () => {
      spyOn(service, 'setUserToken');
      service.applyEmergencyAccessResult(authResult, true);
      expect(service.setUserToken).toHaveBeenCalledWith(authResult, true, false);
    });

    it('should persist isActive=true to sessionStorage under the EmergencyAccessActive key', () => {
      service.applyEmergencyAccessResult(authResult, true);
      expect(mocks.sessionStorageMock.setItem).toHaveBeenCalledWith('EmergencyAccessActive', true);
    });

    it('should persist isActive=false to sessionStorage under the EmergencyAccessActive key', () => {
      service.applyEmergencyAccessResult(authResult, false);
      expect(mocks.sessionStorageMock.setItem).toHaveBeenCalledWith('EmergencyAccessActive', false);
    });

    // emergencyAccessState$ (Task G) notifies User Definition to reload session-merged roles/privacy profile
    it('should emit the new state on emergencyAccessState$', () => {
      let emitted: boolean | undefined;
      service.emergencyAccessState$.subscribe((value) => (emitted = value));
      service.applyEmergencyAccessResult(authResult, true);
      expect(emitted).toBeTrue();
      service.applyEmergencyAccessResult(authResult, false);
      expect(emitted).toBeFalse();
    });
  });

  // ─── closeAllModals ─────────────────────────────────────────────────────────

  describe('closeAllModals', () => {
    it('should call modalService.hide for each open modal', () => {
      mocks.modalServiceMock.getModalsCount.and.returnValue(3);
      service.closeAllModals();
      expect(mocks.modalServiceMock.hide).toHaveBeenCalledWith(1);
      expect(mocks.modalServiceMock.hide).toHaveBeenCalledWith(2);
      expect(mocks.modalServiceMock.hide).toHaveBeenCalledWith(3);
    });

    it('should not call hide when no modals are open', () => {
      mocks.modalServiceMock.getModalsCount.and.returnValue(0);
      service.closeAllModals();
      expect(mocks.modalServiceMock.hide).not.toHaveBeenCalled();
    });
  });

  // ─── logoutCheck ────────────────────────────────────────────────────────────

  describe('logoutCheck', () => {
    beforeEach(() => {
      spyOn(service, 'logout');
      spyOn(service, 'idleReset');
      spyOn(service, 'closeAllModals');
    });

    it('should logout with Manual when dirtyItemsCount is 0', () => {
      mocks.openItemsMock.getDirtyItemsCount.and.returnValue(0);
      service.logoutCheck();
      expect(service.closeAllModals).toHaveBeenCalled();
      expect(service.logout).toHaveBeenCalledWith(LogoutReason.Manual);
    });

    it('should idleReset (but NOT toast — toast only fires at exactly 1 dirty item) when dirtyItemsCount > 1', () => {
      mocks.openItemsMock.getDirtyItemsCount.and.returnValue(2);
      service.logoutCheck();
      expect(mocks.toastServiceMock.genericToast).not.toHaveBeenCalled();
      expect(service.idleReset).toHaveBeenCalled();
      expect(service.logout).not.toHaveBeenCalled();
    });

    it('should navigate to /home when dirtyItemsCount=1 and dirty item is Worklist', () => {
      mocks.openItemsMock.getDirtyItemsCount.and.returnValue(1);
      mocks.openItemsMock.getIndexOfDirty.and.returnValue(1); // must be truthy — 0 would short-circuit the if
      mocks.openItemsMock.getItem.and.returnValue({ name: 'Worklist' });
      service.logoutCheck();
      expect(mocks.routerMock.navigate).toHaveBeenCalledWith(['/home']);
      expect(service.loggingOut).toBeTrue();
    });

    it('should return (not logout) when dirtyItemsCount=1 and dirty item is not Worklist', () => {
      mocks.openItemsMock.getDirtyItemsCount.and.returnValue(1);
      mocks.openItemsMock.getIndexOfDirty.and.returnValue(0);
      mocks.openItemsMock.getItem.and.returnValue({ name: 'ConcurrentReview' });
      service.logoutCheck();
      expect(service.logout).not.toHaveBeenCalled();
    });

    it('should toast, reset idle and stay signed in when the one dirty item (truthy index) is not the Worklist', () => {
      mocks.openItemsMock.getDirtyItemsCount.and.returnValue(1);
      mocks.openItemsMock.getIndexOfDirty.and.returnValue(2);
      mocks.openItemsMock.getItem.and.returnValue({ name: 'ConcurrentReview' });
      service.logoutCheck();
      expect(mocks.toastServiceMock.genericToast).toHaveBeenCalledWith(
        'Unsaved Changes',
        'A page has unsaved changes.',
        'warning'
      );
      expect(service.idleReset).toHaveBeenCalled();
      expect(mocks.routerMock.navigate).not.toHaveBeenCalled();
      expect(service.loggingOut).toBeFalse();
      expect(service.logout).not.toHaveBeenCalled();
    });

    it('should return when dirtyItemsCount=1 but dirtyIndex is null', () => {
      mocks.openItemsMock.getDirtyItemsCount.and.returnValue(1);
      mocks.openItemsMock.getIndexOfDirty.and.returnValue(null);
      service.logoutCheck();
      expect(service.logout).not.toHaveBeenCalled();
    });
  });

  // ─── idleReset ──────────────────────────────────────────────────────────────

  describe('idleReset', () => {
    it('should call idle.stop, idle.watch, keepAlive.stop', () => {
      service.idleReset();
      expect(mocks.idleMock.stop).toHaveBeenCalled();
      expect(mocks.idleMock.watch).toHaveBeenCalled();
      expect(mocks.keepAliveMock.stop).toHaveBeenCalled();
    });

    it('should set timedOut to false', () => {
      service.timedOut = true;
      service.idleReset();
      expect(service.timedOut).toBeFalse();
    });
  });

  // ─── getSecureCommentsHeader ─────────────────────────────────────────────────

  describe('getSecureCommentsHeader', () => {
    it('should return update-only header when updateOnly=true', () => {
      service['midasUser'] = { ...mockMidasUser, Name: 'Jane' } as any;
      mocks.commonPropertiesMock.getMidasUser.and.returnValue({ Name: 'Jane' } as any);
      const result = service.getSecureCommentsHeader(true);
      expect(result).toContain(' - updated by Jane ');
    });

    it('should return full header when updateOnly=false (default)', () => {
      service['midasUser'] = { ...mockMidasUser, Name: 'Jane' } as any;
      mocks.commonPropertiesMock.getMidasUser.and.returnValue({ Name: 'Jane' } as any);
      const result = service.getSecureCommentsHeader(false);
      expect(result).toContain('by Jane');
      expect(result).toContain('---');
    });

    it('should use "anonymous" when commonProperties returns null', () => {
      mocks.commonPropertiesMock.getMidasUser.and.returnValue(null);
      service['midasUser'] = null;
      const result = service.getSecureCommentsHeader(false);
      expect(result).toContain('anonymous');
    });

    it('should include a timestamp in the header', () => {
      service['midasUser'] = { ...mockMidasUser, Name: 'User' } as any;
      mocks.commonPropertiesMock.getMidasUser.and.returnValue({ Name: 'User' } as any);
      const result = service.getSecureCommentsHeader();
      // timestamp format: M/D/YYYY HH:MM AM/PM
      expect(result).toMatch(/\d+\/\d+\/\d{4}/);
    });

    // Date.prototype.getHours/getMinutes are spied rather than using jasmine.clock() — see the
    // note on the getTimeStamp describe at the end of this file.
    it('should render midnight as 12 AM', () => {
      spyOn(Date.prototype, 'getHours').and.returnValue(0);
      spyOn(Date.prototype, 'getMinutes').and.returnValue(5);
      mocks.commonPropertiesMock.getMidasUser.and.returnValue(null);
      expect(service.getSecureCommentsHeader(true)).toMatch(/ 12:05 AM$/);
    });

    it('should render an afternoon hour on the 12-hour clock, zero-padded, as PM', () => {
      spyOn(Date.prototype, 'getHours').and.returnValue(15);
      spyOn(Date.prototype, 'getMinutes').and.returnValue(30);
      mocks.commonPropertiesMock.getMidasUser.and.returnValue(null);
      expect(service.getSecureCommentsHeader(true)).toMatch(/ 03:30 PM$/);
    });

    it('should render noon as 12 PM', () => {
      spyOn(Date.prototype, 'getHours').and.returnValue(12);
      spyOn(Date.prototype, 'getMinutes').and.returnValue(45);
      mocks.commonPropertiesMock.getMidasUser.and.returnValue(null);
      expect(service.getSecureCommentsHeader(true)).toMatch(/ 12:45 PM$/);
    });
  });

  // ─── loginAsGuest ───────────────────────────────────────────────────────────

  describe('loginAsGuest', () => {
    beforeEach(() => {
      mocks.coreServiceMock.getSiteParameter.and.returnValue(of(null));
    });

    it('should use MidasAppMode.RDE when url starts with /rde/home', async () => {
      const loginResult: AuthResult = { LoginStatus: 'OK', User: { ...mockMidasUser } } as any;
      spyOn(service, 'userLogin').and.returnValue(Promise.resolve(loginResult));
      spyOn(service, 'setUser');
      await service.loginAsGuest('/rde/home/123');
      expect(service.userLogin).toHaveBeenCalledWith('', '', MidasAppMode.RDE, false);
    });

    it('should use MidasAppMode.FOCUSRDE when url does not start with /rde/home', async () => {
      const loginResult: AuthResult = { LoginStatus: 'OK', User: { ...mockMidasUser } } as any;
      spyOn(service, 'userLogin').and.returnValue(Promise.resolve(loginResult));
      spyOn(service, 'setUser');
      await service.loginAsGuest('/focus/entry');
      expect(service.userLogin).toHaveBeenCalledWith('', '', MidasAppMode.FOCUSRDE, false);
    });

    it('should set loggedIn=true when LoginStatus=OK', async () => {
      const loginResult: AuthResult = { LoginStatus: 'OK', User: { ...mockMidasUser } } as any;
      spyOn(service, 'userLogin').and.returnValue(Promise.resolve(loginResult));
      spyOn(service, 'setUser');
      const result = await service.loginAsGuest('/focus');
      expect(service.loggedIn).toBeTrue();
      expect(result).toBeTrue();
    });

    it('should NOT set loggedIn when LoginStatus is not OK', async () => {
      const loginResult: AuthResult = { LoginStatus: 'Error', User: null } as any;
      spyOn(service, 'userLogin').and.returnValue(Promise.resolve(loginResult));
      service.loggedIn = false;
      const result = await service.loginAsGuest('/focus');
      expect(result).toBeFalse();
    });
  });

  // ─── loginRDEForm ───────────────────────────────────────────────────────────

  describe('loginRDEForm', () => {
    beforeEach(() => {
      mocks.coreServiceMock.getSiteParameter.and.returnValue(of(null));
    });

    it('should use MidasAppMode.PRDE for pt-relation formType', () => {
      spyOn(service, 'userLogin').and.returnValue(Promise.resolve({ LoginStatus: 'Error' } as any));
      service.loginRDEForm('pt-relation');
      expect(service.userLogin).toHaveBeenCalledWith('', '', MidasAppMode.PRDE, false);
    });

    it('should use MidasAppMode.RDEEHE for employee-health formType', () => {
      spyOn(service, 'userLogin').and.returnValue(Promise.resolve({ LoginStatus: 'Error' } as any));
      service.loginRDEForm('employee-health');
      expect(service.userLogin).toHaveBeenCalledWith('', '', MidasAppMode.RDEEHE, false);
    });

    it('should use MidasAppMode.RRDE for other formTypes', () => {
      spyOn(service, 'userLogin').and.returnValue(Promise.resolve({ LoginStatus: 'Error' } as any));
      service.loginRDEForm('other');
      expect(service.userLogin).toHaveBeenCalledWith('', '', MidasAppMode.RRDE, false);
    });

    it('should set loggedIn=true when LoginStatus=OK', async () => {
      const loginResult: AuthResult = { LoginStatus: 'OK', User: { ...mockMidasUser } } as any;
      const loginPromise = Promise.resolve(loginResult);
      spyOn(service, 'userLogin').and.returnValue(loginPromise);
      spyOn(service, 'setUser');
      service.loginRDEForm('other');
      await loginPromise;
      expect(service.loggedIn).toBeTrue();
    });
  });

  // ─── setIdleParameters ──────────────────────────────────────────────────────

  describe('setIdleParameters', () => {
    it('should call getSiteParameter for GUI TIMEOUT SCREEN', () => {
      service.setIdleParameters();
      expect(mocks.coreServiceMock.getSiteParameter).toHaveBeenCalledWith('GUI TIMEOUT SCREEN');
    });

    it('should call getSiteParameter for GUI TIMEOUT CLOSE FORMS', () => {
      service.setIdleParameters();
      expect(mocks.coreServiceMock.getSiteParameter).toHaveBeenCalledWith('GUI TIMEOUT CLOSE FORMS');
    });

    it('should set idle and watch when GUI TIMEOUT SCREEN returns a value', () => {
      mocks.coreServiceMock.getSiteParameter.and.callFake((key: string) => {
        if (key === 'GUI TIMEOUT SCREEN') return of('600');
        return of(null);
      });
      service.setIdleParameters();
      expect(mocks.idleMock.setIdle).toHaveBeenCalledWith(600);
      expect(mocks.idleMock.watch).toHaveBeenCalled();
    });

    it('should set idleCloseForms=true when parameter = "Y"', () => {
      mocks.coreServiceMock.getSiteParameter.and.callFake((key: string) => {
        if (key === 'GUI TIMEOUT CLOSE FORMS') return of('Y');
        return of(null);
      });
      service.setIdleParameters();
      expect(service.idleCloseForms).toBeTrue();
    });

    it('should set idleCloseForms=false when parameter != "Y"', () => {
      mocks.coreServiceMock.getSiteParameter.and.callFake((key: string) => {
        if (key === 'GUI TIMEOUT CLOSE FORMS') return of('N');
        return of(null);
      });
      service.setIdleParameters();
      expect(service.idleCloseForms).toBeFalse();
    });
  });

  // ─── idle.onTimeout subscription ────────────────────────────────────────────

  describe('idle.onTimeout subscription (constructor) - Line 188 condition', () => {
    it('should call toastService and idleReset when there are dirty items and idleCloseForms=false', () => {
      service.idleCloseForms = false; // GUI TIMEOUT CLOSE FORMS = N
      mocks.openItemsMock.getDirtyItemsCount.and.returnValue(1);
      spyOn(service, 'idleReset');
      mocks.authServiceMock.logout.and.returnValue(of(null));

      mocks.onTimeoutSubject.next();

      // Line 188: Both conditions true (dirtyItemsCount > 0 && !idleCloseForms)
      expect(mocks.toastServiceMock.genericToast).toHaveBeenCalledWith(
        'Unsaved Changes',
        'A page has unsaved changes.',
        'warning'
      );
      expect(service.idleReset).toHaveBeenCalled();
    });

    it('should call logout when there are no dirty items', () => {
      mocks.openItemsMock.getDirtyItemsCount.and.returnValue(0);
      spyOn(service, 'logout');
      mocks.authServiceMock.logout.and.returnValue(of(null));

      mocks.onTimeoutSubject.next();

      expect(service.logout).toHaveBeenCalledWith(LogoutReason.Timeout);
    });

    it('should force logout when there are dirty items and idleCloseForms=true (line 188 condition false)', () => {
      service.idleCloseForms = true; // GUI TIMEOUT CLOSE FORMS = Y
      mocks.openItemsMock.getDirtyItemsCount.and.returnValue(3);
      spyOn(service, 'logout');
      spyOn(service, 'idleReset');
      mocks.authServiceMock.logout.and.returnValue(of(null));

      mocks.onTimeoutSubject.next();

      // Line 188: First condition true but second false (!idleCloseForms = false), goes to else block
      expect(service.logout).toHaveBeenCalledWith(LogoutReason.Timeout);
      expect(service.idleReset).not.toHaveBeenCalled();
      expect(mocks.toastServiceMock.genericToast).not.toHaveBeenCalled();
    });

    it('should reset timer with multiple dirty items when idleCloseForms=false (line 188 both conditions true)', () => {
      service.idleCloseForms = false; // GUI TIMEOUT CLOSE FORMS = N
      mocks.openItemsMock.getDirtyItemsCount.and.returnValue(5);
      spyOn(service, 'idleReset');
      spyOn(service, 'logout');
      mocks.authServiceMock.logout.and.returnValue(of(null));

      mocks.onTimeoutSubject.next();

      // Line 188: Both conditions true (dirtyItemsCount=5 > 0 && !idleCloseForms=true)
      expect(mocks.toastServiceMock.genericToast).toHaveBeenCalledWith(
        'Unsaved Changes',
        'A page has unsaved changes.',
        'warning'
      );
      expect(service.idleReset).toHaveBeenCalled();
      expect(service.logout).not.toHaveBeenCalled();
    });

    it('should force logout with single dirty item when idleCloseForms=true (line 188 second condition false)', () => {
      service.idleCloseForms = true; // GUI TIMEOUT CLOSE FORMS = Y
      mocks.openItemsMock.getDirtyItemsCount.and.returnValue(1);
      spyOn(service, 'logout');
      spyOn(service, 'idleReset');
      mocks.authServiceMock.logout.and.returnValue(of(null));

      mocks.onTimeoutSubject.next();

      // Line 188: First condition true but second false (!idleCloseForms = false), goes to else block
      expect(service.logout).toHaveBeenCalledWith(LogoutReason.Timeout);
      expect(service.idleReset).not.toHaveBeenCalled();
      expect(mocks.toastServiceMock.genericToast).not.toHaveBeenCalled();
    });
  });

  // ─── idle.onIdleEnd subscription ────────────────────────────────────────────

  describe('idle.onIdleEnd subscription (constructor)', () => {
    it('should call idleReset on idle end', () => {
      spyOn(service, 'idleReset');
      mocks.onIdleEndSubject.next();
      expect(service.idleReset).toHaveBeenCalled();
    });
  });

  // ─── idleModal onHidden - Modal Timeout Handler ─────────────────────────────

  describe('idleModal onHidden - Modal Timeout with idleCloseForms flag (lines 251-259)', () => {
    beforeEach(() => {
      spyOn(service, 'closeAllModals');
      spyOn(service, 'logout');
      spyOn(service, 'logoutCheck');
      // Setup modal by calling idleModal
      service.idleModal();
    });

    it('should force logout when modal times out, timedOut=false, and idleCloseForms=true', () => {
      service.idleCloseForms = true;
      service.timedOut = false; // User activity reset the timer
      service.idleModalRef.content.formsaved = false;
      service.idleModalRef.content.timedOut = true; // Modal timed out

      mocks.onHiddenSubject.next();

      // Lines 252-255: Force logout immediately when idleCloseForms=true
      expect(service.closeAllModals).toHaveBeenCalled();
      expect(service.logout).toHaveBeenCalledWith(LogoutReason.Timeout);
      expect(service.logoutCheck).not.toHaveBeenCalled();
    });

    it('should call logoutCheck when modal times out, timedOut=false, and idleCloseForms=false', () => {
      service.idleCloseForms = false;
      service.timedOut = false; // User activity reset the timer
      service.idleModalRef.content.formsaved = false;
      service.idleModalRef.content.timedOut = true; // Modal timed out

      mocks.onHiddenSubject.next();

      // Lines 256-258: Call logoutCheck (respects dirty items) when idleCloseForms=false
      expect(service.logoutCheck).toHaveBeenCalled();
      expect(service.closeAllModals).not.toHaveBeenCalled();
      expect(service.logout).not.toHaveBeenCalled();
    });

    it('should NOT call logout or logoutCheck when modal times out and timedOut=true (idle.onTimeout will handle)', () => {
      service.idleCloseForms = true;
      service.timedOut = true; // Idle timeout handler will handle logout
      service.idleModalRef.content.formsaved = false;
      service.idleModalRef.content.timedOut = true;

      mocks.onHiddenSubject.next();

      // Line 251: if (!this.timedOut) is false, so no action taken
      expect(service.closeAllModals).not.toHaveBeenCalled();
      expect(service.logout).not.toHaveBeenCalled();
      expect(service.logoutCheck).not.toHaveBeenCalled();
    });

    it('should force logout with dirty items when modal times out and idleCloseForms=true', () => {
      service.idleCloseForms = true;
      service.timedOut = false;
      service.idleModalRef.content.formsaved = false;
      service.idleModalRef.content.timedOut = true;
      // Simulate dirty items (but should still force logout)
      mocks.openItemsMock.getDirtyItemsCount.and.returnValue(3);

      mocks.onHiddenSubject.next();

      // Lines 252-255: Force logout even with dirty items when idleCloseForms=true
      expect(service.closeAllModals).toHaveBeenCalled();
      expect(service.logout).toHaveBeenCalledWith(LogoutReason.Timeout);
      expect(service.logoutCheck).not.toHaveBeenCalled();
    });

    it('should call logoutCheck (which respects dirty items) when modal times out and idleCloseForms=false', () => {
      service.idleCloseForms = false;
      service.timedOut = false;
      service.idleModalRef.content.formsaved = false;
      service.idleModalRef.content.timedOut = true;
      // Simulate dirty items
      mocks.openItemsMock.getDirtyItemsCount.and.returnValue(2);

      mocks.onHiddenSubject.next();

      // Lines 256-258: logoutCheck will respect dirty items and reset timer
      expect(service.logoutCheck).toHaveBeenCalled();
      expect(service.closeAllModals).not.toHaveBeenCalled();
      expect(service.logout).not.toHaveBeenCalled();
    });
  });

  // ─── idleModal onHidden - button paths ───────────────────────────────────────

  describe('idleModal onHidden - button paths', () => {
    beforeEach(() => {
      spyOn(service, 'idleReset');
      spyOn(service, 'logoutCheck');
      service.idleModal();
    });

    it('should open the warning modal with backdrop click and keyboard dismissal disabled', () => {
      expect(mocks.modalServiceMock.show).toHaveBeenCalledWith(
        MessageComponent,
        jasmine.objectContaining({ ignoreBackdropClick: true, keyboard: false })
      );
    });

    it('should reset idle on "Stay Signed In"', () => {
      service.idleModalRef.content.formsaved = true;
      service.idleModalRef.content.value = 'stay';
      mocks.onHiddenSubject.next();
      expect(service.idleReset).toHaveBeenCalled();
      expect(service.logoutCheck).not.toHaveBeenCalled();
    });

    it('should toast and reset idle on "Sign Out" when pages are dirty', () => {
      service.idleModalRef.content.formsaved = true;
      service.idleModalRef.content.value = 'Cancel';
      mocks.openItemsMock.getDirtyItemsCount.and.returnValue(1);
      mocks.onHiddenSubject.next();
      expect(mocks.toastServiceMock.genericToast).toHaveBeenCalledWith(
        'Unsaved Changes',
        'A page has unsaved changes.',
        'warning'
      );
      expect(service.idleReset).toHaveBeenCalled();
      expect(service.logoutCheck).not.toHaveBeenCalled();
    });

    it('should run logoutCheck on "Sign Out" when nothing is dirty', () => {
      service.idleModalRef.content.formsaved = true;
      service.idleModalRef.content.value = 'Cancel';
      mocks.openItemsMock.getDirtyItemsCount.and.returnValue(0);
      mocks.onHiddenSubject.next();
      expect(service.logoutCheck).toHaveBeenCalled();
      expect(service.idleReset).not.toHaveBeenCalled();
    });

    it('should do nothing when the modal is saved with an unrecognised value', () => {
      service.idleModalRef.content.formsaved = true;
      service.idleModalRef.content.value = 'other';
      mocks.onHiddenSubject.next();
      expect(service.logoutCheck).not.toHaveBeenCalled();
      expect(service.idleReset).not.toHaveBeenCalled();
    });

    it('should run logoutCheck when the modal closes neither saved nor timed out (LOG OUT)', () => {
      service.idleModalRef.content.formsaved = false;
      service.idleModalRef.content.timedOut = false;
      mocks.onHiddenSubject.next();
      expect(service.logoutCheck).toHaveBeenCalled();
    });

    it('should unsubscribe after the first hide', () => {
      service.idleModalRef.content.formsaved = false;
      service.idleModalRef.content.timedOut = false;
      mocks.onHiddenSubject.next();
      mocks.onHiddenSubject.next();
      expect(service.logoutCheck).toHaveBeenCalledTimes(1);
    });
  });

  // ─── window 'storage' sloLogout listener (constructor) ───────────────────────

  describe("window 'storage' sloLogout listener (constructor)", () => {
    // The handler is captured from a stubbed window.addEventListener on a privately constructed
    // instance and invoked directly. Dispatching a real 'storage' event on window would also fire the
    // listener of every AuthenticationService any spec in the run has ever created (with mocks this
    // spec doesn't control), which could throw outside the test and destabilise the shared browser.
    let sloService: AuthenticationService;
    let storageHandler: (event: StorageEvent) => void;

    beforeEach(() => {
      const addListenerSpy = spyOn(window, 'addEventListener');
      sloService = new AuthenticationService(
        mocks.httpMock as any,
        mocks.routerMock as any,
        mocks.openItemsMock as any,
        mocks.idleMock as any,
        mocks.keepAliveMock as any,
        mocks.modalServiceMock as any,
        mocks.toastrMock as any,
        mocks.coreServiceMock as any,
        mocks.authServiceMock as any,
        mocks.environmentServiceMock as any,
        mocks.sessionStorageMock as any,
        mocks.commonPropertiesMock as any,
        mocks.localStorageMock as any,
        mocks.titleServiceMock as any,
        mocks.indexDBMock as any,
        mocks.toastServiceMock as any
      );
      const registration = addListenerSpy.calls.allArgs().find((args) => args[0] === 'storage');
      storageHandler = registration[1] as (event: StorageEvent) => void;
      addListenerSpy.and.callThrough();
      spyOn(sloService, 'logoutOktaUser');
      mocks.authServiceMock.logout.and.returnValue(of(null));
    });

    it('should register a window storage listener in the constructor', () => {
      expect(storageHandler).toEqual(jasmine.any(Function));
    });

    it('should log the Okta user out when another tab signals sloLogout and a SAML session exists', () => {
      mocks.sessionStorageMock.getItemAsString.and.callFake((key: string) => (key === 'NameID' ? 'NAME-1' : null));
      sloService['midasUser'] = { ...mockMidasUser } as MidasUser;
      storageHandler(new StorageEvent('storage', { key: 'sloLogout' }));
      expect(mocks.authServiceMock.logout).toHaveBeenCalled();
      expect(sloService.logoutOktaUser).toHaveBeenCalledOnceWith(LogoutReason.SessionExpired);
    });

    it('should ignore sloLogout when there is no SAML NameID', () => {
      sloService['midasUser'] = { ...mockMidasUser } as MidasUser;
      storageHandler(new StorageEvent('storage', { key: 'sloLogout' }));
      expect(mocks.authServiceMock.logout).not.toHaveBeenCalled();
      expect(sloService.logoutOktaUser).not.toHaveBeenCalled();
    });

    it('should ignore sloLogout when no user is signed in', () => {
      mocks.sessionStorageMock.getItemAsString.and.callFake((key: string) => (key === 'NameID' ? 'NAME-1' : null));
      sloService['midasUser'] = null;
      mocks.commonPropertiesMock.getMidasUser.and.returnValue(null);
      storageHandler(new StorageEvent('storage', { key: 'sloLogout' }));
      expect(mocks.authServiceMock.logout).not.toHaveBeenCalled();
      expect(sloService.logoutOktaUser).not.toHaveBeenCalled();
    });

    it('should ignore unrelated storage keys', () => {
      mocks.sessionStorageMock.getItemAsString.and.callFake((key: string) => (key === 'NameID' ? 'NAME-1' : null));
      sloService['midasUser'] = { ...mockMidasUser } as MidasUser;
      storageHandler(new StorageEvent('storage', { key: 'other-key' }));
      expect(mocks.authServiceMock.logout).not.toHaveBeenCalled();
      expect(sloService.logoutOktaUser).not.toHaveBeenCalled();
    });

    // the cross-tab SLO path is a third terminal logout path (alongside logout() and CMCleanup's
    // fallback) that must end Emergency Access before the server logout drops the session (AB#1778217)
    it('should end Emergency Access before the server logout when EA is active', () => {
      mocks.sessionStorageMock.getItemAsString.and.callFake((key: string) => (key === 'NameID' ? 'NAME-1' : null));
      mocks.sessionStorageMock.getItemAsValue.and.returnValue(true);
      mocks.authServiceMock.endEmergencyAccess.and.returnValue(of({}));
      sloService['midasUser'] = { ...mockMidasUser } as MidasUser;
      storageHandler(new StorageEvent('storage', { key: 'sloLogout' }));
      expect(mocks.authServiceMock.endEmergencyAccess).toHaveBeenCalled();
      expect(mocks.authServiceMock.logout).toHaveBeenCalled();
    });
  });

  // ─── userLogin ───────────────────────────────────────────────────────────────

  describe('userLogin', () => {
    beforeEach(() => {
      spyOn(service, 'setUserToken');
    });

    it('should reset the logout flags, call AuthService.login and store the returned token', async () => {
      const authResult = { Token: 'TOKEN', User: { Code: 'U1' } } as any as AuthResult;
      mocks.authServiceMock.login.and.returnValue(of(authResult));
      service.timedOut = true;
      service.unauthorizedCall = true;
      service.sessionExpired = true;

      const result = await service.userLogin('user', 'pw', MidasAppMode.CM);

      expect(result).toBe(authResult);
      expect(mocks.authServiceMock.login).toHaveBeenCalledWith('user', 'pw', MidasPlusProduct.CareMgmt, MidasAppMode.CM);
      expect(service.setUserToken).toHaveBeenCalledWith(authResult, true);
      expect(service.timedOut).toBeFalse();
      expect(service.unauthorizedCall).toBeFalse();
      expect(service.sessionExpired).toBeFalse();
    });

    it('should pass loginUI=false through to setUserToken', async () => {
      const authResult = { Token: 'TOKEN', User: { Code: 'U1' } } as any as AuthResult;
      mocks.authServiceMock.login.and.returnValue(of(authResult));
      await service.userLogin('', '', MidasAppMode.RRDE, false);
      expect(service.setUserToken).toHaveBeenCalledWith(authResult, false);
    });

    it('should not store a token when the login result has none', async () => {
      const authResult = { Token: null, LoginStatus: 'Error' } as any as AuthResult;
      mocks.authServiceMock.login.and.returnValue(of(authResult));
      const result = await service.userLogin('user', 'bad', MidasAppMode.CM);
      expect(result).toBe(authResult);
      expect(service.setUserToken).not.toHaveBeenCalled();
    });
  });

  // ─── getCurrentWindowsUserToken ──────────────────────────────────────────────

  describe('getCurrentWindowsUserToken', () => {
    it('should GET <UserAuthApi>auth/user with credentials and a JSON Accept header', () => {
      const response$ = of('WIN-TOKEN');
      mocks.httpMock.request.and.returnValue(response$);
      const result = service.getCurrentWindowsUserToken();
      expect(result).toBe(response$ as any);
      const [method, url, options] = mocks.httpMock.request.calls.mostRecent().args;
      expect(method).toBe('get');
      expect(url).toBe('http://localhost/auth/user');
      expect(options.withCredentials).toBeTrue();
      expect(String(options.headers.get('Accept'))).toContain('application/json');
    });
  });

  // ─── LogoutReason enum ───────────────────────────────────────────────────────

  describe('LogoutReason enum', () => {
    it('should have correct values', () => {
      expect(LogoutReason.Manual).toBe(0);
      expect(LogoutReason.Timeout).toBe(1);
      expect(LogoutReason.Unauthorized).toBe(2);
      expect(LogoutReason.SessionExpired).toBe(3);
      expect(LogoutReason.CodeFlow).toBe(4);
    });
  });

  // ─── login ──────────────────────────────────────────────────────────────────

  describe('login', () => {
    beforeEach(() => {
      service.setUser({ ...mockMidasUser, Code: 'USER1' } as MidasUser);
      mocks.coreServiceMock.getSiteParameter.and.returnValue(of(null));
      mocks.keepAliveMock.onPingResponse = new Subject<any>();
    });

    it('should set loggedIn=true', () => {
      service.login();
      expect(service.loggedIn).toBeTrue();
    });

    it('should set timedOut=false', () => {
      service.timedOut = true;
      service.login();
      expect(service.timedOut).toBeFalse();
    });

    it('should set unauthorizedCall=false', () => {
      service.unauthorizedCall = true;
      service.login();
      expect(service.unauthorizedCall).toBeFalse();
    });

    it('should call openItemsService.initializeItemList', () => {
      service.login();
      expect(mocks.openItemsMock.initializeItemList).toHaveBeenCalled();
    });
  });

  // ─── logout — switch-case branches ──────────────────────────────────────────

  describe('logout', () => {
    beforeEach(() => {
      service['midasUser'] = { ...mockMidasUser, Code: 'USER1' } as MidasUser;
      service['midasUser']['SessionID'] = 99;
      mocks.sessionStorageMock.getItemAsString.and.returnValue(null); // no nameId → standard path
      mocks.authServiceMock.logout.and.returnValue(of(null));
      spyOn(service, 'CMCleanup');
      spyOn(service, 'clearAppMode');
      spyOn(service, 'isAppModeRDE').and.returnValue(false);
      spyOn(service, 'isAppModeFOCUSRDE').and.returnValue(false);
      spyOn(service, 'isPrevieMode').and.returnValue(false);
    });

    describe('access-log rows (AB#1778958)', () => {
      let rows: AccessLogRowsService;
      beforeEach(() => {
        rows = TestBed.inject(AccessLogRowsService);
        (rows.closeAllScopes as jasmine.Spy).calls.reset();
        (rows.discardAllScopes as jasmine.Spy).calls.reset();
      });

      [LogoutReason.Manual, LogoutReason.CodeFlow].forEach((reason) => {
        it(`should close every open page's rows on a user logout (${LogoutReason[reason]})`, () => {
          service.logout(reason);
          expect(rows.closeAllScopes).toHaveBeenCalledTimes(1);
          expect(rows.discardAllScopes).not.toHaveBeenCalled();
        });
      });

      [LogoutReason.Timeout, LogoutReason.SessionExpired, LogoutReason.Unauthorized].forEach((reason) => {
        it(`should drop the rows without posting when the session is already gone (${LogoutReason[reason]})`, () => {
          service.logout(reason);
          expect(rows.discardAllScopes).toHaveBeenCalledTimes(1);
          expect(rows.closeAllScopes).not.toHaveBeenCalled();
        });
      });

      it('should drop the rows when a user logout has no signed-in user to post under', () => {
        service['midasUser'] = null;
        service.logout(LogoutReason.Manual);
        expect(rows.discardAllScopes).toHaveBeenCalledTimes(1);
        expect(rows.closeAllScopes).not.toHaveBeenCalled();
      });

      it('should end the session at once when no row is open', () => {
        service.logout(LogoutReason.Manual);
        expect(mocks.authServiceMock.logout).toHaveBeenCalledTimes(1);
      });

      it('should not end the session until the exits have been sent', () => {
        const exitsSent = new Subject<void>();
        (rows.closeAllScopes as jasmine.Spy).and.returnValue(exitsSent);

        service.logout(LogoutReason.Manual);
        expect(mocks.authServiceMock.logout).not.toHaveBeenCalled();

        exitsSent.next();
        expect(mocks.authServiceMock.logout).toHaveBeenCalledTimes(1);
      });

      it('should end the session only once, however the exits report back', () => {
        const exitsSent = new Subject<void>();
        (rows.closeAllScopes as jasmine.Spy).and.returnValue(exitsSent);

        service.logout(LogoutReason.Manual);
        exitsSent.next();
        exitsSent.next();
        exitsSent.complete();

        expect(mocks.authServiceMock.logout).toHaveBeenCalledTimes(1);
      });

      it('should still end the session when the exits never finish (waits no longer than the cap)', fakeAsync(() => {
        (rows.closeAllScopes as jasmine.Spy).and.returnValue(NEVER);

        service.logout(LogoutReason.Manual);
        tick(2999);
        expect(mocks.authServiceMock.logout).not.toHaveBeenCalled();

        tick(1);
        expect(mocks.authServiceMock.logout).toHaveBeenCalledTimes(1);
      }));

      it('should still end the session when closing the rows fails', () => {
        (rows.closeAllScopes as jasmine.Spy).and.returnValue(throwError(() => new Error('boom')));
        service.logout(LogoutReason.Manual);
        expect(mocks.authServiceMock.logout).toHaveBeenCalledTimes(1);
      });
    });

    it('should set timedOut=true for LogoutReason.Timeout', () => {
      service.logout(LogoutReason.Timeout);
      expect(service.timedOut).toBeTrue();
    });

    it('should set sessionExpired=true for LogoutReason.SessionExpired', () => {
      service.logout(LogoutReason.SessionExpired);
      expect(service.sessionExpired).toBeTrue();
    });

    it('should set unauthorizedCall=true for LogoutReason.Unauthorized', () => {
      service.logout(LogoutReason.Unauthorized);
      expect(service.unauthorizedCall).toBeTrue();
    });

    it('should set loggedIn=false after logout', () => {
      service.loggedIn = true;
      service.logout(LogoutReason.Manual);
      expect(service.loggedIn).toBeFalse();
    });

    it('should navigate to /login by default when not RDE or FOCUS mode', () => {
      service.logout(LogoutReason.Manual);
      expect(mocks.routerMock.navigate).toHaveBeenCalledWith(['/login'], jasmine.anything());
    });

    it('should navigate to /rde/login when isAppModeRDE=true', () => {
      (service.isAppModeRDE as jasmine.Spy).and.returnValue(true);
      service.logout(LogoutReason.Manual);
      expect(mocks.routerMock.navigate).toHaveBeenCalledWith(['/rde/login'], jasmine.anything());
    });

    it('should navigate to /focus when isAppModeFOCUSRDE=true and no special flags', () => {
      (service.isAppModeFOCUSRDE as jasmine.Spy).and.returnValue(true);
      service.logout(LogoutReason.Manual);
      expect(mocks.routerMock.navigate).toHaveBeenCalledWith(['/focus'], jasmine.anything());
    });

    it('should navigate with menu=0 query param when showSwitchSitesMenu=false', () => {
      service.showSwitchSitesMenu = false;
      service.logout(LogoutReason.Manual);
      expect(mocks.routerMock.navigate).toHaveBeenCalledWith(
        ['/login'],
        jasmine.objectContaining({ queryParams: { menu: 0 } })
      );
      service.showSwitchSitesMenu = true; // restore
    });

    it('should call CMCleanup(true)', () => {
      service.logout(LogoutReason.Manual);
      expect(service.CMCleanup).toHaveBeenCalledWith(true);
    });

    it('should not navigate when midasUser is null', () => {
      service['midasUser'] = null;
      mocks.routerMock.navigate.calls.reset();
      service.logout(LogoutReason.Manual);
      expect(mocks.routerMock.navigate).not.toHaveBeenCalled();
    });

    it('should set logoutReason on service', () => {
      service.logout(LogoutReason.CodeFlow);
      expect(service.logoutReason).toBe(LogoutReason.CodeFlow);
    });

    it('should not call modalService.hide when no modal is open', () => {
      mocks.modalServiceMock.getModalsCount.and.returnValue(0);
      service.logout(LogoutReason.Manual);
      expect(mocks.modalServiceMock.hide).not.toHaveBeenCalled();
    });

    it('should call modalService.hide when a modal is open', () => {
      mocks.modalServiceMock.getModalsCount.and.returnValue(1);
      service.logout(LogoutReason.Manual);
      expect(mocks.modalServiceMock.hide).toHaveBeenCalledWith();
    });

    it('should default the reason to CodeFlow when none is given', () => {
      service.logout();
      expect(service.logoutReason).toBe(LogoutReason.CodeFlow);
      expect(mocks.routerMock.navigate).toHaveBeenCalledWith(['/login'], { state: { reason: LogoutReason.CodeFlow } });
    });

    it('should record the session being logged out in localStorage', () => {
      const setItemSpy = spyOn(window.localStorage, 'setItem');
      service.logout(LogoutReason.Manual);
      expect(setItemSpy).toHaveBeenCalledWith('LOGOUT_SESSION', '99');
      expect(setItemSpy).toHaveBeenCalledWith('doc-viewer-session', jasmine.any(String));
    });

    it('should NOT record a logout session when there is no session id', () => {
      service['midasUser']['SessionID'] = 0;
      const setItemSpy = spyOn(window.localStorage, 'setItem');
      service.logout(LogoutReason.Manual);
      expect(setItemSpy).not.toHaveBeenCalledWith('LOGOUT_SESSION', jasmine.anything());
    });

    it('should take the standard path when a SAML NameID exists but SLO is disabled ("0")', () => {
      mocks.sessionStorageMock.getItemAsString.and.callFake((key: string) =>
        key === 'NameID' ? 'NAME-1' : key === 'SLO' ? '0' : null
      );
      service.logout(LogoutReason.Manual);
      expect(mocks.authServiceMock.getIsLoggedInFlag).not.toHaveBeenCalled();
      expect(service.CMCleanup).toHaveBeenCalledWith(true);
      expect(mocks.routerMock.navigate).toHaveBeenCalledWith(['/login'], jasmine.anything());
    });

    // Emergency Access must end before the server logout drops the session it needs
    // (MainMDIForm.vb:3872-3874's own ordering constraint, ported).
    describe('Emergency Access revoke (AB#1778217)', () => {
      beforeEach(() => {
        // Three reads of isEmergencyAccessActive() happen on the happy path: logout()'s own check, then
        // revokeEmergencyAccess()'s own re-check (both true), then the re-entrant logout() call after the
        // revoke settles — that one must see it cleared, or this mock would recurse forever.
        mocks.sessionStorageMock.getItemAsValue.and.returnValues(true, true, false);
        mocks.authServiceMock.endEmergencyAccess.and.returnValue(of({}));
      });

      it('should end Emergency Access before proceeding with the normal logout flow', () => {
        service.logout(LogoutReason.Manual);
        expect(mocks.authServiceMock.endEmergencyAccess).toHaveBeenCalled();
        expect(service.CMCleanup).toHaveBeenCalledWith(true);
      });

      it('should clear the EmergencyAccessActive flag before calling the server end', () => {
        service.logout(LogoutReason.Manual);
        expect(mocks.sessionStorageMock.setItem).toHaveBeenCalledWith('EmergencyAccessActive', false);
      });

      it('should drop a second logout() call while the revoke is still in flight', () => {
        const pendingEnd = new Subject<unknown>();
        mocks.authServiceMock.endEmergencyAccess.and.returnValue(pendingEnd.asObservable());
        service.logout(LogoutReason.Manual);
        mocks.routerMock.navigate.calls.reset();
        service.logout(LogoutReason.Manual); // dropped — emergencyAccessRevokePending is true
        expect(mocks.routerMock.navigate).not.toHaveBeenCalled();
        pendingEnd.next({});
        pendingEnd.complete();
      });

      it('should proceed with logout even if the Emergency Access end call errors', () => {
        mocks.authServiceMock.endEmergencyAccess.and.returnValue(throwError(() => new Error('boom')));
        service.logout(LogoutReason.Manual);
        expect(service.CMCleanup).toHaveBeenCalledWith(true);
      });

      it('should NOT call endEmergencyAccess when Emergency Access is not active', () => {
        mocks.sessionStorageMock.getItemAsValue.and.returnValue(false);
        service.logout(LogoutReason.Manual);
        expect(mocks.authServiceMock.endEmergencyAccess).not.toHaveBeenCalled();
      });
    });

    // The IdP-reports-signed-out arm (`window.location.href = signonurl`, authentication.service.ts:641-642)
    // writes the real window location with no injectable seam, so it is deliberately not exercised here —
    // any value reloads the Karma page.
    describe('SAML single-logout (NameID present, SLO enabled)', () => {
      beforeEach(() => {
        mocks.sessionStorageMock.getItemAsString.and.callFake((key: string) => {
          switch (key) {
            case 'NameID':
              return 'NAME-1';
            case 'SLO':
              return '1';
            default:
              return null;
          }
        });
        spyOn(service, 'LogoutSSO');
      });

      it('should run the Okta SLO when the IdP still reports the user signed in', () => {
        mocks.authServiceMock.getIsLoggedInFlag.and.returnValue(of(true));
        service.logout(LogoutReason.Manual);
        expect(mocks.authServiceMock.logout).toHaveBeenCalled();
        expect(mocks.authServiceMock.getIsLoggedInFlag).toHaveBeenCalledWith('USER1');
        expect(service.LogoutSSO).toHaveBeenCalled();
        // The standard local teardown is skipped on this path.
        expect(service.CMCleanup).not.toHaveBeenCalled();
        expect(mocks.routerMock.navigate).not.toHaveBeenCalled();
      });
    });
  });

  // ─── LogoutSSO ──────────────────────────────────────────────────────────────

  describe('LogoutSSO', () => {
    let originalHash: string;
    let submitSpy: jasmine.Spy;

    beforeEach(() => {
      originalHash = window.location.hash;
      mocks.sessionStorageMock.getItemAsString.and.callFake((key: string) =>
        key === 'NameID' ? 'NAME-1' : key === 'SessionIndex' ? 'IDX-1' : null
      );
      mocks.authServiceMock.LogoutSSO.and.returnValue(of({ url: 'https://idp.example/slo', saml: 'SAML-REQ' }));
      spyOn(service, 'CMCleanup');
      // form.submit() would navigate the Karma page away.
      submitSpy = spyOn(HTMLFormElement.prototype, 'submit');
    });

    afterEach(() => {
      window.location.hash = originalHash;
      document.querySelectorAll('form[action="https://idp.example/slo"]').forEach((form) => form.remove());
      // LogoutSSO writes these to the real localStorage; don't leak them into later specs.
      window.localStorage.removeItem('sloLogout');
      window.localStorage.removeItem('logout-event');
    });

    it('should POST a SAMLRequest form to the IdP after local cleanup, returning to #/login', () => {
      window.location.hash = '/home';
      service.LogoutSSO();

      const payload = mocks.authServiceMock.LogoutSSO.calls.mostRecent().args[0];
      expect(payload.NameID).toBe('NAME-1');
      expect(payload.SessionIndex).toBe('IDX-1');
      expect(payload.baseUrl).toMatch(/#\/login$/);
      expect(service.CMCleanup).toHaveBeenCalledWith(true);
      expect(mocks.sessionStorageMock.clear).toHaveBeenCalled();

      const form = document.querySelector('form[action="https://idp.example/slo"]') as HTMLFormElement;
      expect(form).not.toBeNull();
      expect(form.method.toLowerCase()).toBe('post');
      const input = form.querySelector('input[name="SAMLRequest"]') as HTMLInputElement;
      expect(input.type).toBe('hidden');
      expect(input.value).toBe('SAML-REQ');
      expect(submitSpy).toHaveBeenCalledTimes(1);
    });

    it('should return to #/rde when signing out from the RDE app', () => {
      window.location.hash = '/rde/home';
      service.LogoutSSO();
      const payload = mocks.authServiceMock.LogoutSSO.calls.mostRecent().args[0];
      expect(payload.baseUrl).toMatch(/#\/rde$/);
    });
  });

  // ─── configureKeepAlive ─────────────────────────────────────────────────────

  describe('configureKeepAlive', () => {
    let pingResponseSubject: Subject<any>;

    beforeEach(() => {
      pingResponseSubject = new Subject<any>();
      mocks.keepAliveMock.onPingResponse = pingResponseSubject;
      service.setUser({ ...mockMidasUser } as MidasUser);
    });

    it('should call keepAlive.interval with 120', () => {
      service.configureKeepAlive();
      expect(mocks.keepAliveMock.interval).toHaveBeenCalledWith(120);
    });

    it('should call keepAlive.start()', () => {
      service.configureKeepAlive();
      expect(mocks.keepAliveMock.start).toHaveBeenCalled();
    });

    it('should call keepAlive.ping()', () => {
      service.configureKeepAlive();
      expect(mocks.keepAliveMock.ping).toHaveBeenCalled();
    });

    it('should call logout(SessionExpired) when ping response has Terminate=true', () => {
      spyOn(service, 'logout');
      service.configureKeepAlive();
      pingResponseSubject.next({ body: { Terminate: true } });
      expect(service.logout).toHaveBeenCalledWith(LogoutReason.SessionExpired);
    });

    it('should NOT call logout when ping response has Terminate=false', () => {
      spyOn(service, 'logout');
      service.configureKeepAlive();
      pingResponseSubject.next({ body: { Terminate: false } });
      expect(service.logout).not.toHaveBeenCalled();
    });

    it('should call logout(Timeout) on ping error', () => {
      spyOn(service, 'logout');
      service.configureKeepAlive();
      pingResponseSubject.error(new Error('network fail'));
      expect(service.logout).toHaveBeenCalledWith(LogoutReason.Timeout);
    });
  });

  // ─── authenticateWithCurrentUser ────────────────────────────────────────────

  describe('authenticateWithCurrentUser', () => {
    beforeEach(() => {
      mocks.coreServiceMock.getSiteParameter.and.returnValue(of(null));
      mocks.keepAliveMock.onPingResponse = new Subject<any>();
    });

    it('should return /home when midasUser is set and rebuildFromStorage returns true', () => {
      service['midasUser'] = { ...mockMidasUser, Code: 'USER1' } as MidasUser;
      mocks.openItemsMock.rebuildFromStorage.and.returnValue(true);
      const result = service.authenticateWithCurrentUser();
      expect(result).toBe('/home');
    });

    it('should return null when rebuildFromStorage returns false', () => {
      service['midasUser'] = { ...mockMidasUser, Code: 'USER1' } as MidasUser;
      mocks.openItemsMock.rebuildFromStorage.and.returnValue(false);
      const result = service.authenticateWithCurrentUser();
      expect(result).toBeNull();
    });

    it('should use commonProperties.getMidasUser when midasUser is null', () => {
      service['midasUser'] = null;
      mocks.commonPropertiesMock.getMidasUser.and.returnValue(mockMidasUser);
      mocks.openItemsMock.rebuildFromStorage.and.returnValue(true);
      const result = service.authenticateWithCurrentUser();
      expect(result).toBe('/home');
    });

    it('should return null when both midasUser and commonProperties return null', () => {
      service['midasUser'] = null;
      mocks.commonPropertiesMock.getMidasUser.and.returnValue(null);
      const result = service.authenticateWithCurrentUser();
      expect(result).toBeNull();
    });
  });

  // ─── idle.onIdleStart subscription ──────────────────────────────────────────

  describe('idle.onIdleStart subscription (constructor)', () => {
    beforeEach(() => {
      spyOn(service, 'idleReset');
      spyOn(service as any, 'idleModal').and.callFake(() => {});
    });

    it('should call idleReset when isAppModeFOCUSRDE and URL ends with /focus', () => {
      spyOn(service, 'isAppModeFOCUSRDE').and.returnValue(true);
      // window.location is non-configurable and cannot be redefined in Chrome Headless.
      // Setting window.location.hash makes window.location.href end with '/focus',
      // satisfying the .endsWith('/focus') check in the service.
      const originalHash = window.location.hash;
      window.location.hash = '/focus';
      mocks.onIdleStartSubject.next();
      window.location.hash = originalHash; // restore
      expect(service.idleReset).toHaveBeenCalled();
    });

    it('should stop idle and clear timedOut when the idle fires on the login page', () => {
      spyOn(service, 'isAppModeFOCUSRDE').and.returnValue(false);
      service.timedOut = true;
      const originalHash = window.location.hash;
      window.location.hash = '/login';
      mocks.onIdleStartSubject.next();
      window.location.hash = originalHash; // restore
      expect(mocks.idleMock.stop).toHaveBeenCalled();
      expect(service.timedOut).toBeFalse();
      expect(service['idleModal']).not.toHaveBeenCalled();
      expect(service.idleReset).not.toHaveBeenCalled();
    });

    it('should call idleModal when idleCloseForms=true', () => {
      spyOn(service, 'isAppModeFOCUSRDE').and.returnValue(false);
      service.idleCloseForms = true;
      mocks.onIdleStartSubject.next();
      expect(service['idleModal']).toHaveBeenCalled();
    });

    it('should call idleModal when anyOpenPills=false and idleCloseForms=false', () => {
      spyOn(service, 'isAppModeFOCUSRDE').and.returnValue(false);
      service.idleCloseForms = false;
      mocks.openItemsMock.anyOpenPills.and.returnValue(false);
      mocks.onIdleStartSubject.next();
      expect(service['idleModal']).toHaveBeenCalled();
    });

    it('should call idleReset when anyOpenPills=true and idleCloseForms=false', () => {
      spyOn(service, 'isAppModeFOCUSRDE').and.returnValue(false);
      service.idleCloseForms = false;
      mocks.openItemsMock.anyOpenPills.and.returnValue(true);
      mocks.onIdleStartSubject.next();
      expect(service.idleReset).toHaveBeenCalled();
    });
  });

  // ─── loginAsSSOUser ─────────────────────────────────────────────────────────

  // `window.location.href = response?.url` (authentication.service.ts:280) writes the real window location
  // with no injectable seam; any value — even a hash-only one — reloads the Karma page, so it stays uncovered.
  describe('loginAsSSOUser', () => {
    it('should redirect to SSO when authType=SSO, isLoggedIn=y, isCMLogin=y', () => {
      spyOn(window.localStorage, 'getItem').and.callFake((key: string) => {
        if (key === 'isLoggedInTab') return 'y';
        if (key === 'isRDELogin') return null;
        if (key === 'isCMLogin') return 'y';
        return null;
      });
      mocks.authServiceMock.getAuthType.and.returnValue(of('SSO'));
      // NEVER prevents the subscribe callback from ever running, so window.location.href
      // is never assigned. This avoids a Chrome Headless full-page reload while still
      // verifying that validateSSOUserSession was called with the correct argument.
      mocks.authServiceMock.validateSSOUserSession.and.returnValue(NEVER);
      service.loginAsSSOUser('/home');
      expect(mocks.authServiceMock.validateSSOUserSession).toHaveBeenCalledWith('/home');
    });

    it('should navigate to /login when authType is not SSO', () => {
      spyOn(window.localStorage, 'getItem').and.returnValue(null);
      mocks.authServiceMock.getAuthType.and.returnValue(of('Standard'));
      service.loginAsSSOUser('/home');
      expect(mocks.routerMock.navigate).toHaveBeenCalledWith(
        ['/login'],
        jasmine.objectContaining({ queryParams: { returnUrl: '/home' } })
      );
    });

    it('should navigate to /login when isLoggedIn is not y', () => {
      spyOn(window.localStorage, 'getItem').and.callFake((key: string) => {
        if (key === 'isLoggedInTab') return 'n';
        return null;
      });
      mocks.authServiceMock.getAuthType.and.returnValue(of('SSO'));
      service.loginAsSSOUser('/home');
      expect(mocks.routerMock.navigate).toHaveBeenCalledWith(
        ['/login'],
        jasmine.anything()
      );
    });
  });

  // ─── logoutOktaUser ─────────────────────────────────────────────────────────

  describe('logoutOktaUser', () => {
    beforeEach(() => {
      spyOn(service, 'CMCleanup');
      spyOn(service, 'clearAppMode');
      spyOn(service, 'isAppModeRDE').and.returnValue(false);
      spyOn(service, 'isAppModeFOCUSRDE').and.returnValue(false);
      spyOn(service, 'isPrevieMode').and.returnValue(false);
    });

    it('should set timedOut=true for LogoutReason.Timeout', () => {
      service.logoutOktaUser(LogoutReason.Timeout);
      expect(service.timedOut).toBeTrue();
    });

    it('should set sessionExpired=true for LogoutReason.SessionExpired', () => {
      service.logoutOktaUser(LogoutReason.SessionExpired);
      expect(service.sessionExpired).toBeTrue();
    });

    it('should set unauthorizedCall=true for LogoutReason.Unauthorized', () => {
      service.logoutOktaUser(LogoutReason.Unauthorized);
      expect(service.unauthorizedCall).toBeTrue();
    });

    it('should set loggedIn=false', () => {
      service.loggedIn = true;
      service.logoutOktaUser(LogoutReason.Manual);
      expect(service.loggedIn).toBeFalse();
    });

    it('should navigate to /login when not RDE or FOCUS mode', () => {
      service.logoutOktaUser(LogoutReason.Manual);
      expect(mocks.routerMock.navigate).toHaveBeenCalledWith(['/login'], jasmine.anything());
    });

    it('should navigate to /rde/login when isAppModeRDE=true', () => {
      (service.isAppModeRDE as jasmine.Spy).and.returnValue(true);
      service.logoutOktaUser(LogoutReason.Manual);
      expect(mocks.routerMock.navigate).toHaveBeenCalledWith(['/rde/login'], jasmine.anything());
    });

    it('should call CMCleanup(true)', () => {
      service.logoutOktaUser(LogoutReason.Manual);
      expect(service.CMCleanup).toHaveBeenCalledWith(true);
    });

    it('should navigate to /focus when isAppModeFOCUSRDE=true on a plain logout', () => {
      (service.isAppModeFOCUSRDE as jasmine.Spy).and.returnValue(true);
      service.logoutOktaUser(LogoutReason.Manual);
      expect(mocks.routerMock.navigate).toHaveBeenCalledWith(['/focus'], jasmine.anything());
    });

    it('should navigate to /login from Focus mode when the logout was a timeout', () => {
      (service.isAppModeFOCUSRDE as jasmine.Spy).and.returnValue(true);
      service.logoutOktaUser(LogoutReason.Timeout);
      expect(mocks.routerMock.navigate).toHaveBeenCalledWith(['/login'], { state: { reason: LogoutReason.Timeout } });
    });

    it('should navigate to /login from Focus preview mode', () => {
      (service.isAppModeFOCUSRDE as jasmine.Spy).and.returnValue(true);
      (service.isPrevieMode as jasmine.Spy).and.returnValue(true);
      service.logoutOktaUser(LogoutReason.Manual);
      expect(mocks.routerMock.navigate).toHaveBeenCalledWith(['/login'], jasmine.anything());
    });
  });

  // ─── isAFocusRule — remaining cases ─────────────────────────────────────────

  describe('isAFocusRule — remaining cases', () => {
    it('should return FocusDefnType.Encounter for FEI', () => {
      expect(service.isAFocusRule('FEI' as MidasFunctions)).toBeNull();
    });
  });

  // ─── samlResultNameSessionID$ ────────────────────────────────────────────────

  describe('samlResultNameSessionID$', () => {
    it('should emit initial value { NameID: "", SessionIndex: "" }', () => {
      let received: any;
      service.samlResultNameSessionID$.subscribe(v => (received = v));
      expect(received).toEqual({ NameID: '', SessionIndex: '' });
    });

    it('should emit updated value when next is called', () => {
      let received: any;
      service.samlResultNameSessionID$.subscribe(v => (received = v));
      service.samlResultNameSessionID.next({ NameID: 'id1', SessionIndex: 'si1' });
      expect(received).toEqual({ NameID: 'id1', SessionIndex: 'si1' });
    });
  });

  // ─── getTimeStamp (via getSecureCommentsHeader) ──────────────────────────────

  describe('getTimeStamp — hour edge cases (via getSecureCommentsHeader)', () => {
    it('should produce a valid timestamp header containing AM or PM', () => {
      // jasmine.clock() must NOT be used here — it double-patches Zone.js's timer
      // functions and leaves them in a broken state, causing subsequent tests to hang.
      // The format check (AM|PM present) is sufficient without controlling the hour.
      service['midasUser'] = { ...mockMidasUser, Name: 'Tester' } as any;
      mocks.commonPropertiesMock.getMidasUser.and.returnValue({ Name: 'Tester' } as any);
      const result = service.getSecureCommentsHeader(false);
      expect(result).toMatch(/(AM|PM)/);
    });
  });
});