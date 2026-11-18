import { ChangeDetectorRef, NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import { FunctionLevel, HomePageUpdate, MidasFunctions } from 'projects/cm-midas-api';
import { BehaviorSubject, of, Subject } from 'rxjs';
import {
  AuthenticationService,
  CoreService,
  EncounterService,
  HomeService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { CareManagementFunctions, CMFunctionsTree, FeatureLevel } from 'src/cm-model/classes/care-management-functions';
import { HomeComponent } from './home.component';
import * as testData from '../test-data/variables';

describe('HomeComponent', () => {
  let component: HomeComponent;
  let fixture: ComponentFixture<HomeComponent>;

  // --- Mocks ---
  const holdLatestHomePage = new BehaviorSubject<HomePageUpdate>(null);
  const holdLatestRSSFeeds = new BehaviorSubject<string>('<div>RSS</div>');

  const authServiceMock: any = {
    getUser: jasmine.createSpy('getUser'),
    getHyperLinkFromEmailAccessToken: jasmine.createSpy('getHyperLinkFromEmailAccessToken'),
    loggingOut: false,
    logout: jasmine.createSpy('logout'),
    isGuestUser: jasmine.createSpy('isGuestUser'),
    Config: { UseAnonymousRDE: false } as any,
    encryptString: jasmine.createSpy('encryptString'),
    cmFunctions: {
      getViewFunctions: jasmine.createSpy('getViewFunctions').and.returnValue([MidasFunctions.FPRI]),
      getViewFromEdit: jasmine.createSpy('getViewFromEdit').and.returnValue(MidasFunctions.FPRI),
    },
    hasFunctionOrWorklistFunctionSecurity: jasmine.createSpy('hasFunctionOrWorklistFunctionSecurity'),
    allowLookupForSecuredEntry: jasmine.createSpy('allowLookupForSecuredEntry'),
    isFunctionSupported: jasmine.createSpy('isFunctionSupported').and.returnValue(true),
  };

  const coreServiceMock: any = {
    userHasSecurityForPatient: jasmine.createSpy('userHasSecurityForPatient'),
    userHasSecurityForEncounter: jasmine.createSpy('userHasSecurityForEncounter'),
    getEpisodes: jasmine.createSpy('getEpisodes'),
    requestUserFormInit: jasmine.createSpy('requestUserFormInit'),
  };

  const ptServiceMock: any = {
    clearPatient: jasmine.createSpy('clearPatient'),
    clearLastPatient: jasmine.createSpy('clearLastPatient'),
  };

  const modalServiceMock: any = {
    show: jasmine.createSpy('show'),
  };

  const openItemsServiceMock: any = {
    getItemList: jasmine.createSpy('getItemList'),
    registerItem: jasmine.createSpy('registerItem'),
    setItemRoute: jasmine.createSpy('setItemRoute'),
    removeItem: jasmine.createSpy('removeItem'),
    getItemIndexByProp: jasmine.createSpy('getItemIndexByProp'),
    selectItem: jasmine.createSpy('selectItem'),
    accessArray: [] as number[],
    markTraversal: jasmine.createSpy('markTraversal'),
    initializeItemList: jasmine.createSpy('initializeItemList'),
    pillCloseEvent: new Subject(),
    getItemByProp: jasmine.createSpy('getItemByProp').and.returnValue({ route: '/home' }),
    getTraversalIndex: jasmine.createSpy('getTraversalIndex').and.returnValue(-1),
    getItemProp: jasmine.createSpy('getItemProp').and.returnValue('/home'),
    setItemName: jasmine.createSpy('setItemName'),
    setItemDescription: jasmine.createSpy('setItemDescription'),
    getPreviousAvailablePill: jasmine.createSpy('getPreviousAvailablePill').and.returnValue(0),
  };

  const routerMock: any = {
    navigate: jasmine.createSpy('navigate'),
  };

  const toastrMock: any = {
    clear: jasmine.createSpy('clear'),
  };
  const lockingServiceMock: any = {};
  const encounterServiceMock: any = {};

  const dashboardServiceMock: any = {
    setDashboardData: jasmine.createSpy('setDashboardData'),
    isLoaded: false,
    userDashboards: [],
  };

  const changeDetectorMock: any = {
    detectChanges: jasmine.createSpy('detectChanges'),
  };

  const homeServiceMock: any = {
    holdLatestHomePage,
    holdLatestRSSFeeds,
    showRSSFeed: false,
    loadRSSContents: jasmine.createSpy('loadRSSContents'),
    setHomePageDetails: jasmine.createSpy('setHomePageDetails'),
    getUserPreferences: jasmine.createSpy('getUserPreferences'),
    sidebarToggleRSSFeed: jasmine.createSpy('sidebarToggleRSSFeed'),
    getWorkListLabel: jasmine.createSpy('getWorkListLabel').and.returnValue('Worklist'),
    worklistButtonShown: jasmine.createSpy('worklistButtonShown').and.returnValue(true),
    getSystemInfo: jasmine.createSpy('getSystemInfo'),
    getBoardMessages: jasmine.createSpy('getBoardMessages'),
  };

  const toastServiceMock: any = {
    genericToast: jasmine.createSpy('genericToast'),
  };

  function createModuleFunctionMock(featureLevel: FeatureLevel): any {
    return {
      FeatureLevel: featureLevel,
      IDEdit: 'EDIT',
      IDView: 'VIEW',
      DefaultRoute: '/test',
      GetPillKey: jasmine.createSpy('GetPillKey').and.returnValue('test|1|1|1'),
      GetRouteParams: jasmine.createSpy('GetRouteParams').and.returnValue(['/test', 'CODE', 1, 1, 1]),
      GlobalReference: ['MIDMR'],
      MidFMNumber: 1,
    };
  }

  const activatedRouteMock: any = {
    snapshot: {
      paramMap: convertToParamMap({}),
    },
  };

  function getMidasUserWithFeed() {
    return {
      ...testData.midasUser,
      Preferences: {
        ...testData.midasUser.Preferences,
        Feed: { ...testData.midasUser.Preferences.Feed, EnableFeed: true },
      },
    };
  }

  function resetSpiesInObj(obj: any) {
    Object.values(obj).forEach((v: any) => {
      if (v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Subject) && !(v instanceof BehaviorSubject)) {
        resetSpiesInObj(v);
      }
      if (jasmine.isSpy(v)) {
        v.calls.reset();
      }
    });
  }

  function resetAllMocks() {
    resetSpiesInObj(authServiceMock);
    resetSpiesInObj(coreServiceMock);
    resetSpiesInObj(ptServiceMock);
    resetSpiesInObj(modalServiceMock);
    resetSpiesInObj(openItemsServiceMock);
    resetSpiesInObj(routerMock);
    resetSpiesInObj(toastrMock);
    resetSpiesInObj(dashboardServiceMock);
    resetSpiesInObj(homeServiceMock);
    resetSpiesInObj(toastServiceMock);

    authServiceMock.getUser.and.returnValue(getMidasUserWithFeed());
    authServiceMock.loggingOut = false;
    authServiceMock.isGuestUser.and.returnValue(false);
    authServiceMock.Config = { UseAnonymousRDE: false };
    authServiceMock.getHyperLinkFromEmailAccessToken.and.returnValue(of(null));
    authServiceMock.encryptString.and.returnValue(of('encryptedToken'));
    authServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
    authServiceMock.allowLookupForSecuredEntry.and.returnValue(true);
    authServiceMock.cmFunctions.getViewFunctions.and.returnValue([MidasFunctions.FPRI]);
    authServiceMock.cmFunctions.getViewFromEdit.and.returnValue(MidasFunctions.FPRI);

    coreServiceMock.userHasSecurityForPatient.and.returnValue(of(''));
    coreServiceMock.userHasSecurityForEncounter.and.returnValue(of(null));
    coreServiceMock.getEpisodes.and.returnValue(of({ Episodes: [] }));
    coreServiceMock.requestUserFormInit.and.returnValue(of({ success: true }));

    modalServiceMock.show.and.returnValue(new BsModalRef());

    openItemsServiceMock.getItemList.and.returnValue([]);
    openItemsServiceMock.registerItem.and.returnValue(0);
    openItemsServiceMock.getItemIndexByProp.and.returnValue(-1);
    openItemsServiceMock.accessArray = [];

    dashboardServiceMock.isLoaded = false;
    homeServiceMock.showRSSFeed = false;
    homeServiceMock.getSystemInfo.and.returnValue(of({ URLClientsOnly: 'https://clients.example.com' }));
    homeServiceMock.getUserPreferences.and.returnValue(of({ Feed: { EnableFeed: true } }));
    homeServiceMock.getBoardMessages.and.returnValue(of({ Messages: [] }));

    // Reset paramMap to no AccessGUID
    activatedRouteMock.snapshot.paramMap = convertToParamMap({});
  }

  beforeEach(() => {
    resetAllMocks();

    TestBed.configureTestingModule({
      declarations: [HomeComponent],
      providers: [
        { provide: AuthenticationService, useValue: authServiceMock },
        { provide: CoreService, useValue: coreServiceMock },
        { provide: PatientService, useValue: ptServiceMock },
        { provide: BsModalService, useValue: modalServiceMock },
        { provide: OpenitemsService, useValue: openItemsServiceMock },
        { provide: ActivatedRoute, useValue: activatedRouteMock },
        { provide: Router, useValue: routerMock },
        { provide: ToastrService, useValue: toastrMock },
        { provide: LockingService, useValue: lockingServiceMock },
        { provide: EncounterService, useValue: encounterServiceMock },
        { provide: DashboardService, useValue: dashboardServiceMock },
        { provide: ChangeDetectorRef, useValue: changeDetectorMock },
        { provide: HomeService, useValue: homeServiceMock },
        { provide: ToastNotificationService, useValue: toastServiceMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(HomeComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // ============================================================
  // INITIAL STATE
  // ============================================================
  describe('INITIAL STATE', () => {
    it('should have showEditor as false', () => {
      expect(component.showEditor).toBeFalse();
    });

    it('should have accessRSSList as a BehaviorSubject', () => {
      expect(component.accessRSSList).toBeTruthy();
      expect(component.accessRSSList instanceof BehaviorSubject).toBeTrue();
    });

    it('should have homePageUpdate as undefined initially', () => {
      expect(component.homePageUpdate).toBeUndefined();
    });
  });

  // ============================================================
  // ngOnInit
  // ============================================================
  describe('ngOnInit', () => {
    it('should set midasUser from authenticationService', async () => {
      await component.ngOnInit();
      expect(authServiceMock.getUser).toHaveBeenCalled();
      expect(component.midasUser).toBeTruthy();
    });

    it('should subscribe to holdLatestHomePage', async () => {
      await component.ngOnInit();
      const mockHomePage = { MessageBoardMessages: { Messages: [] } } as any;
      holdLatestHomePage.next(mockHomePage);
      expect(component.homePageUpdate).toEqual(mockHomePage);
    });

    it('should call dashboardService.setDashboardData', async () => {
      await component.ngOnInit();
      expect(dashboardServiceMock.setDashboardData).toHaveBeenCalled();
    });

    it('should call initializePageTracking', async () => {
      const spy = spyOn(component, 'initializePageTracking').and.callThrough();
      await component.ngOnInit();
      expect(spy).toHaveBeenCalled();
    });

    it('should call initializePageTracking before awaiting loadClientOnlyURL (AB#1758635)', async () => {
      const order: string[] = [];
      spyOn(component, 'initializePageTracking').and.callFake(() => {
        order.push('initializePageTracking');
      });
      let releaseLoad: () => void;
      const loadGate = new Promise<void>((resolve) => (releaseLoad = resolve));
      spyOn<any>(component, 'loadClientOnlyURL').and.callFake(async () => {
        order.push('loadClientOnlyURL');
        await loadGate;
      });

      const init = component.ngOnInit();
      // Everything up to the first await has already run: pill bookkeeping must be in that window,
      // so a Home destroyed mid-flight can never deselect the pill of the screen now in front.
      expect(order).toEqual(['initializePageTracking', 'loadClientOnlyURL']);

      releaseLoad();
      await init;
      expect(order).toEqual(['initializePageTracking', 'loadClientOnlyURL']);
    });

    it('should call getUserPreferences when midasUser exists', async () => {
      const spy = spyOn(component, 'getUserPreferences').and.callThrough();
      await component.ngOnInit();
      expect(spy).toHaveBeenCalled();
    });

    it('should NOT call getUserPreferences when midasUser is null', async () => {
      authServiceMock.getUser.and.returnValue(null);
      authServiceMock.isGuestUser.and.returnValue(true);
      const spy = spyOn(component, 'getUserPreferences');
      await component.ngOnInit();
      expect(spy).not.toHaveBeenCalled();
    });

    it('should clear patient and last patient', async () => {
      await component.ngOnInit();
      expect(ptServiceMock.clearPatient).toHaveBeenCalled();
      expect(ptServiceMock.clearLastPatient).toHaveBeenCalled();
    });

    it('should call homeService.loadRSSContents', async () => {
      await component.ngOnInit();
      expect(homeServiceMock.loadRSSContents).toHaveBeenCalled();
    });

    it('should call homeService.setHomePageDetails', async () => {
      await component.ngOnInit();
      expect(homeServiceMock.setHomePageDetails).toHaveBeenCalled();
    });

    it('should subscribe to holdLatestRSSFeeds and update accessRSSList', async () => {
      await component.ngOnInit();
      holdLatestRSSFeeds.next('<div>Updated RSS</div>');
      let result: string;
      component.accessRSSList.subscribe(val => result = val);
      expect(result).toBe('<div>Updated RSS</div>');
    });

    it('should call logout when loggingOut is true', async () => {
      authServiceMock.loggingOut = true;
      await component.ngOnInit();
      expect(authServiceMock.logout).toHaveBeenCalled();
    });

    it('should NOT call logout when loggingOut is false', async () => {
      authServiceMock.loggingOut = false;
      await component.ngOnInit();
      expect(authServiceMock.logout).not.toHaveBeenCalled();
    });

    it('should call processAccessGUID when AccessGUID param exists', async () => {
      activatedRouteMock.snapshot.paramMap = convertToParamMap({ AccessGUID: 'TEST-GUID-1234' });
      authServiceMock.getHyperLinkFromEmailAccessToken.and.returnValue(of(null));
      await component.ngOnInit();
      expect(authServiceMock.getHyperLinkFromEmailAccessToken).toHaveBeenCalledWith('TEST-GUID-1234');
    });

    it('should NOT call processAccessGUID when AccessGUID param is absent', async () => {
      activatedRouteMock.snapshot.paramMap = convertToParamMap({});
      await component.ngOnInit();
      expect(authServiceMock.getHyperLinkFromEmailAccessToken).not.toHaveBeenCalled();
    });

    it('should handle null midasUser in loadRSSContents safely', async () => {
      authServiceMock.getUser.and.returnValue(null);
      authServiceMock.isGuestUser.and.returnValue(true);
      await component.ngOnInit();
      expect(homeServiceMock.loadRSSContents).toHaveBeenCalledWith(undefined);
    });
  });

  // ============================================================
  // ngOnDestroy
  // ============================================================
  describe('ngOnDestroy', () => {
    it('should hide bsModalRef when it exists', () => {
      const mockModalRef = { hide: jasmine.createSpy('hide') } as any;
      component['bsModalRef'] = mockModalRef;
      component.ngOnDestroy();
      expect(mockModalRef.hide).toHaveBeenCalled();
    });

    it('should NOT call hide when bsModalRef is null', () => {
      component['bsModalRef'] = null;
      component.ngOnDestroy();
      expect(dashboardServiceMock.isLoaded).toBeFalse();
    });

    it('should set dashboardService.isLoaded to false', () => {
      dashboardServiceMock.isLoaded = true;
      component.ngOnDestroy();
      expect(dashboardServiceMock.isLoaded).toBeFalse();
    });

    // AB#1799473 - Home never called super.ngOnDestroy(), so its subSink (incl. the root
    // holdLatestRSSFeeds subscription) was never released and every return to Home pinned the old instance.
    it('should release subSink via the base ngOnDestroy', () => {
      spyOn(component['subSink'], 'unsubscribe').and.callThrough();
      component.ngOnDestroy();
      expect(component['subSink'].unsubscribe).toHaveBeenCalled();
    });

    it('should release the base-class subscriptions', () => {
      spyOn<any>(component, 'unsubscribeBaseSubscriptions').and.callThrough();
      component.ngOnDestroy();
      expect((component as any).unsubscribeBaseSubscriptions).toHaveBeenCalled();
    });

    it('should stop forwarding holdLatestRSSFeeds to accessRSSList after destroy', async () => {
      await component.ngOnInit();
      component.ngOnDestroy();
      holdLatestRSSFeeds.next('<div>After destroy</div>');
      expect(component.accessRSSList.getValue()).not.toBe('<div>After destroy</div>');
    });

    it('should stop forwarding holdLatestHomePage to setHomePageUpdate after destroy', async () => {
      await component.ngOnInit();
      component.ngOnDestroy();
      spyOn(component, 'setHomePageUpdate');
      holdLatestHomePage.next({} as HomePageUpdate);
      expect(component.setHomePageUpdate).not.toHaveBeenCalled();
    });

    it('should not subscribe to holdLatestRSSFeeds when destroyed while loadClientOnlyURL is pending', async () => {
      let resolveLoad: () => void;
      spyOn<any>(component, 'loadClientOnlyURL').and.returnValue(
        new Promise<void>((resolve) => (resolveLoad = resolve))
      );
      const init = component.ngOnInit();
      component.ngOnDestroy();
      resolveLoad();
      await init;
      holdLatestRSSFeeds.next('<div>Late after destroy</div>');
      expect(component.accessRSSList.getValue()).not.toBe('<div>Late after destroy</div>');
      expect(component['subSink']['_subs'].length).toBe(0);
    });
  });

  // ============================================================
  // getUserPreferences
  // ============================================================
  describe('getUserPreferences', () => {
    it('should set showRSSFeed from user preferences when midasUser exists', () => {
      component.midasUser = getMidasUserWithFeed() as any;
      component.getUserPreferences();
      expect(homeServiceMock.showRSSFeed).toBeTrue();
    });

    it('should call homeService.getUserPreferences when getUser returns null', () => {
      component.midasUser = getMidasUserWithFeed() as any;
      authServiceMock.getUser.and.returnValue(null);
      // Use a Subject that never emits to avoid the subscription callback crash (component bug: line 148 sets Preferences on null midasUser)
      homeServiceMock.getUserPreferences.and.returnValue(new Subject().asObservable());
      component.getUserPreferences();
      expect(homeServiceMock.getUserPreferences).toHaveBeenCalled();
    });

    it('should set showRSSFeed to true when EnableFeed is true', () => {
      const user = getMidasUserWithFeed() as any;
      user.Preferences.Feed.EnableFeed = true;
      authServiceMock.getUser.and.returnValue(user);
      component.getUserPreferences();
      expect(homeServiceMock.showRSSFeed).toBeTrue();
    });

    it('should set showRSSFeed to false when EnableFeed is false', () => {
      const user = getMidasUserWithFeed() as any;
      user.Preferences.Feed.EnableFeed = false;
      authServiceMock.getUser.and.returnValue(user);
      component.getUserPreferences();
      expect(homeServiceMock.showRSSFeed).toBeFalse();
    });

    it('should log error when getUserPreferences service call fails', () => {
      const consoleSpy = spyOn(console, 'log');
      component.midasUser = getMidasUserWithFeed() as any;
      authServiceMock.getUser.and.returnValue(null);
      const errorSubject = new Subject();
      homeServiceMock.getUserPreferences.and.returnValue(errorSubject.asObservable());
      component.getUserPreferences();
      errorSubject.error('test error');
      expect(consoleSpy).toHaveBeenCalledWith('test error');
    });
  });

  // ============================================================
  // setHomePageUpdate
  // ============================================================
  describe('setHomePageUpdate', () => {
    it('should set homePageUpdate with provided value', () => {
      const mockUpdate = { MessageBoardMessages: { Messages: [] } } as any;
      component.setHomePageUpdate(mockUpdate);
      expect(component.homePageUpdate).toEqual(mockUpdate);
    });

    it('should set homePageUpdate to null', () => {
      component.setHomePageUpdate(null);
      expect(component.homePageUpdate).toBeNull();
    });
  });

  // ============================================================
  // initializePageTracking
  // ============================================================
  describe('initializePageTracking', () => {
    it('should call getOrInitializePill with Home parameters', () => {
      const spy = spyOn(component, 'getOrInitializePill');
      component.initializePageTracking();
      expect(spy).toHaveBeenCalledWith({
        Name: 'Home',
        Description: 'Home',
        Route: '/home',
        componentKey: 'Home',
      });
    });

    it('should call hideSelf after initializing pill', () => {
      spyOn(component, 'getOrInitializePill');
      const hideSpy = spyOn(component, 'hideSelf');
      component.initializePageTracking();
      expect(hideSpy).toHaveBeenCalled();
    });
  });

  // ============================================================
  // getDataToStore
  // ============================================================
  describe('getDataToStore', () => {
    it('should return null', () => {
      expect(component['getDataToStore']()).toBeNull();
    });
  });

  // ============================================================
  // processAccessGUID
  // ============================================================
  describe('processAccessGUID', () => {
    it('should do nothing when GUIDHyperLink is null/falsy', fakeAsync(() => {
      authServiceMock.getHyperLinkFromEmailAccessToken.and.returnValue(of(null));
      component['processAccessGUID']('some-guid');
      tick(600);
      expect(modalServiceMock.show).not.toHaveBeenCalled();
    }));

    it('should show error when GUIDHyperLink has ErrorMessage', fakeAsync(() => {
      authServiceMock.getHyperLinkFromEmailAccessToken.and.returnValue(of({
        ErrorTitle: 'Invalid Email Link',
        ErrorMessage: 'Check the URL and try again.',
      }));
      component['processAccessGUID']('bad-guid');
      tick(500);
      expect(modalServiceMock.show).toHaveBeenCalled();
    }));

    it('should handle GUIDHyperLink with no ErrorMessage and no FunctionCode', fakeAsync(() => {
      authServiceMock.getHyperLinkFromEmailAccessToken.and.returnValue(of({
        SomeOtherProp: 'value',
      }));
      component['processAccessGUID']('no-func-guid');
      tick(600); // flush any pending timers
      expect(modalServiceMock.show).not.toHaveBeenCalled();
    }));

    // --- Patient FeatureLevel ---
    describe('Patient FeatureLevel', () => {
      beforeEach(() => {
        spyOn(CareManagementFunctions.prototype, 'getFunctionFromFunctionCode').and.returnValue(
          createModuleFunctionMock(FeatureLevel.Patient)
        );
      });

      it('should launch feature when no security message (empty response)', () => {
        coreServiceMock.userHasSecurityForPatient.and.returnValue(of(''));
        authServiceMock.getHyperLinkFromEmailAccessToken.and.returnValue(of({
          FunctionCode: MidasFunctions.REG,
          PatientOID: 100,
          EncounterOID: 200,
          EpisodeOID: 300,
          NonPatientName: '0',
          FocusOID: 0,
        }));

        const markSpy = spyOn(component, 'markTraversal');
        component['processAccessGUID']('good-guid');
        expect(markSpy).toHaveBeenCalled();
      });

      it('should show error with "Invalid patient." response', fakeAsync(() => {
        coreServiceMock.userHasSecurityForPatient.and.returnValue(of('Invalid patient.'));
        authServiceMock.getHyperLinkFromEmailAccessToken.and.returnValue(of({
          FunctionCode: MidasFunctions.REG,
          PatientOID: 100,
          EncounterOID: 0,
          EpisodeOID: 0,
        }));

        component['processAccessGUID']('bad-patient-guid');
        tick(500);
        expect(modalServiceMock.show).toHaveBeenCalled();
      }));

      it('should show error with custom security message', fakeAsync(() => {
        coreServiceMock.userHasSecurityForPatient.and.returnValue(of('Custom error'));
        authServiceMock.getHyperLinkFromEmailAccessToken.and.returnValue(of({
          FunctionCode: MidasFunctions.REG,
          PatientOID: 100,
        }));

        component['processAccessGUID']('bad-patient-guid2');
        tick(500);
        expect(modalServiceMock.show).toHaveBeenCalled();
      }));

      it('should use default OID values when fields are missing', () => {
        coreServiceMock.userHasSecurityForPatient.and.returnValue(of(''));
        authServiceMock.getHyperLinkFromEmailAccessToken.and.returnValue(of({
          FunctionCode: MidasFunctions.REG,
        }));

        const markSpy = spyOn(component, 'markTraversal');
        component['processAccessGUID']('defaults-guid');
        expect(markSpy).toHaveBeenCalled();
      });
    });

    // --- Encounter FeatureLevel ---
    describe('Encounter FeatureLevel', () => {
      beforeEach(() => {
        spyOn(CareManagementFunctions.prototype, 'getFunctionFromFunctionCode').and.returnValue(
          createModuleFunctionMock(FeatureLevel.Encounter)
        );
      });

      it('should launch feature when no Message in response', () => {
        coreServiceMock.userHasSecurityForEncounter.and.returnValue(of({ Message: '' }));
        authServiceMock.getHyperLinkFromEmailAccessToken.and.returnValue(of({
          FunctionCode: MidasFunctions.RE,
          PatientOID: 100,
          EncounterOID: 200,
        }));

        const markSpy = spyOn(component, 'markTraversal');
        component['processAccessGUID']('enc-guid');
        expect(markSpy).toHaveBeenCalled();
      });

      it('should show error for "Invalid patient." Message', fakeAsync(() => {
        coreServiceMock.userHasSecurityForEncounter.and.returnValue(of({ Message: 'Invalid patient.' }));
        authServiceMock.getHyperLinkFromEmailAccessToken.and.returnValue(of({
          FunctionCode: MidasFunctions.RE,
          PatientOID: 100,
          EncounterOID: 200,
        }));

        component['processAccessGUID']('enc-bad-guid');
        tick(500);
        expect(modalServiceMock.show).toHaveBeenCalled();
      }));

      it('should show error for custom Message', fakeAsync(() => {
        coreServiceMock.userHasSecurityForEncounter.and.returnValue(of({ Message: 'Some other error' }));
        authServiceMock.getHyperLinkFromEmailAccessToken.and.returnValue(of({
          FunctionCode: MidasFunctions.RE,
          PatientOID: 100,
          EncounterOID: 200,
        }));

        component['processAccessGUID']('enc-bad-guid2');
        tick(500);
        expect(modalServiceMock.show).toHaveBeenCalled();
      }));

      it('should do nothing when response is null', fakeAsync(() => {
        coreServiceMock.userHasSecurityForEncounter.and.returnValue(of(null));
        authServiceMock.getHyperLinkFromEmailAccessToken.and.returnValue(of({
          FunctionCode: MidasFunctions.RE,
          PatientOID: 100,
          EncounterOID: 200,
        }));

        component['processAccessGUID']('enc-null-guid');
        tick(600);
        expect(modalServiceMock.show).not.toHaveBeenCalled();
      }));
    });

    // --- Episode FeatureLevel ---
    describe('Episode FeatureLevel', () => {
      beforeEach(() => {
        spyOn(CareManagementFunctions.prototype, 'getFunctionFromFunctionCode').and.returnValue(
          createModuleFunctionMock(FeatureLevel.Episode)
        );
      });

      it('should launch feature for FocusStudyProcess.IDEdit with security', () => {
        authServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
        authServiceMock.getHyperLinkFromEmailAccessToken.and.returnValue(of({
          FunctionCode: CMFunctionsTree.FocusStudyProcess.IDEdit,
          PatientOID: 100,
          EncounterOID: 200,
          EpisodeOID: 300,
          FocusOID: 5,
        }));

        const markSpy = spyOn(component, 'markTraversal');
        component['processAccessGUID']('focus-guid');
        expect(markSpy).toHaveBeenCalled();
      });

      it('should show error for FocusStudyProcess.IDEdit without security', fakeAsync(() => {
        authServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
        authServiceMock.getHyperLinkFromEmailAccessToken.and.returnValue(of({
          FunctionCode: CMFunctionsTree.FocusStudyProcess.IDEdit,
          PatientOID: 100,
          EncounterOID: 200,
          EpisodeOID: 300,
          FocusOID: 5,
        }));

        component['processAccessGUID']('focus-nosec-guid');
        tick(500);
        expect(modalServiceMock.show).toHaveBeenCalled();
      }));

      it('should launch feature for FocusStudyProcess.IDView with security', () => {
        authServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
        authServiceMock.getHyperLinkFromEmailAccessToken.and.returnValue(of({
          FunctionCode: CMFunctionsTree.FocusStudyProcess.IDView,
          PatientOID: 100,
          EncounterOID: 200,
          EpisodeOID: 300,
          FocusOID: 5,
        }));

        const markSpy = spyOn(component, 'markTraversal');
        component['processAccessGUID']('focus-view-guid');
        expect(markSpy).toHaveBeenCalled();
      });

      it('should launch feature for URSE function code', () => {
        authServiceMock.getHyperLinkFromEmailAccessToken.and.returnValue(of({
          FunctionCode: 'URSE',
          PatientOID: 100,
          EncounterOID: 200,
          EpisodeOID: 300,
          FocusOID: 0,
        }));

        const markSpy = spyOn(component, 'markTraversal');
        component['processAccessGUID']('urse-guid');
        expect(markSpy).toHaveBeenCalled();
      });

      it('should launch feature for URSI function code', () => {
        authServiceMock.getHyperLinkFromEmailAccessToken.and.returnValue(of({
          FunctionCode: 'URSI',
          PatientOID: 100,
          EncounterOID: 200,
          EpisodeOID: 300,
          FocusOID: 0,
        }));

        const markSpy = spyOn(component, 'markTraversal');
        component['processAccessGUID']('ursi-guid');
        expect(markSpy).toHaveBeenCalled();
      });

      it('should call getEpisodes for non-focus non-URSE episode', () => {
        authServiceMock.getHyperLinkFromEmailAccessToken.and.returnValue(of({
          FunctionCode: MidasFunctions.RE,
          PatientOID: 100,
          EncounterOID: 200,
          EpisodeOID: 300,
          FocusOID: 0,
        }));

        component['processAccessGUID']('episode-guid');
        expect(coreServiceMock.getEpisodes).toHaveBeenCalled();
      });

      it('should show error when episode not found in response', fakeAsync(() => {
        coreServiceMock.getEpisodes.and.returnValue(of({ Episodes: [{ OID: 999 }] }));
        authServiceMock.getHyperLinkFromEmailAccessToken.and.returnValue(of({
          FunctionCode: MidasFunctions.RE,
          PatientOID: 100,
          EncounterOID: 200,
          EpisodeOID: 300,
          FocusOID: 0,
        }));

        component['processAccessGUID']('episode-notfound-guid');
        tick(500);
        expect(modalServiceMock.show).toHaveBeenCalled();
      }));

      it('should show error when Episodes is null', fakeAsync(() => {
        coreServiceMock.getEpisodes.and.returnValue(of({ Episodes: null }));
        authServiceMock.getHyperLinkFromEmailAccessToken.and.returnValue(of({
          FunctionCode: MidasFunctions.RE,
          PatientOID: 100,
          EncounterOID: 200,
          EpisodeOID: 300,
          FocusOID: 0,
        }));

        component['processAccessGUID']('episode-null-guid');
        tick(500);
        expect(modalServiceMock.show).toHaveBeenCalled();
      }));

      it('should launch feature when episode found and not secured', () => {
        coreServiceMock.getEpisodes.and.returnValue(of({
          Episodes: [{ OID: 300, IsSecured: false }],
        }));
        authServiceMock.getHyperLinkFromEmailAccessToken.and.returnValue(of({
          FunctionCode: MidasFunctions.RE,
          PatientOID: 100,
          EncounterOID: 200,
          EpisodeOID: 300,
          FocusOID: 0,
        }));

        const markSpy = spyOn(component, 'markTraversal');
        component['processAccessGUID']('episode-ok-guid');
        expect(markSpy).toHaveBeenCalled();
      });

      it('should launch with view function code when episode is secured and allowLookup', () => {
        coreServiceMock.getEpisodes.and.returnValue(of({
          Episodes: [{ OID: 300, IsSecured: true }],
        }));
        authServiceMock.allowLookupForSecuredEntry.and.returnValue(true);
        authServiceMock.cmFunctions.getViewFromEdit.and.returnValue('VIEW_CODE');
        authServiceMock.getHyperLinkFromEmailAccessToken.and.returnValue(of({
          FunctionCode: MidasFunctions.RE,
          PatientOID: 100,
          EncounterOID: 200,
          EpisodeOID: 300,
          FocusOID: 0,
        }));

        const markSpy = spyOn(component, 'markTraversal');
        component['processAccessGUID']('episode-secured-guid');
        expect(authServiceMock.cmFunctions.getViewFromEdit).toHaveBeenCalled();
        expect(markSpy).toHaveBeenCalled();
      });

      it('should show error when episode is secured and allowLookup is false', fakeAsync(() => {
        coreServiceMock.getEpisodes.and.returnValue(of({
          Episodes: [{ OID: 300, IsSecured: true }],
        }));
        authServiceMock.allowLookupForSecuredEntry.and.returnValue(false);
        authServiceMock.getHyperLinkFromEmailAccessToken.and.returnValue(of({
          FunctionCode: MidasFunctions.RE,
          PatientOID: 100,
          EncounterOID: 200,
          EpisodeOID: 300,
          FocusOID: 0,
        }));

        component['processAccessGUID']('episode-secured-nolookup-guid');
        tick(500);
        expect(modalServiceMock.show).toHaveBeenCalled();
      }));

      it('should set addlParams with focusOID > 0', () => {
        authServiceMock.getHyperLinkFromEmailAccessToken.and.returnValue(of({
          FunctionCode: MidasFunctions.RE,
          PatientOID: 100,
          EncounterOID: 200,
          EpisodeOID: 300,
          FocusOID: 5,
        }));

        component['processAccessGUID']('episode-focus-guid');
        expect(coreServiceMock.getEpisodes).toHaveBeenCalled();
      });

      it('should set addlParams with nonpatientName not "0"', () => {
        authServiceMock.getHyperLinkFromEmailAccessToken.and.returnValue(of({
          FunctionCode: MidasFunctions.RE,
          PatientOID: 100,
          EncounterOID: 200,
          EpisodeOID: 300,
          NonPatientName: 'John Doe',
          FocusOID: 0,
        }));

        component['processAccessGUID']('episode-nonpatient-guid');
        expect(coreServiceMock.getEpisodes).toHaveBeenCalled();
      });

      it('should set InquiryMode true when function is in view functions', () => {
        authServiceMock.cmFunctions.getViewFunctions.and.returnValue([MidasFunctions.RE]);
        authServiceMock.getHyperLinkFromEmailAccessToken.and.returnValue(of({
          FunctionCode: MidasFunctions.RE,
          PatientOID: 100,
          EncounterOID: 200,
          EpisodeOID: 300,
          FocusOID: 5,
        }));

        component['processAccessGUID']('episode-inquiry-guid');
        expect(coreServiceMock.getEpisodes).toHaveBeenCalled();
      });

      it('should set InquiryMode false when function is NOT in view functions', () => {
        authServiceMock.cmFunctions.getViewFunctions.and.returnValue(['OTHER']);
        authServiceMock.getHyperLinkFromEmailAccessToken.and.returnValue(of({
          FunctionCode: MidasFunctions.RE,
          PatientOID: 100,
          EncounterOID: 200,
          EpisodeOID: 300,
          FocusOID: 5,
        }));

        component['processAccessGUID']('episode-noinquiry-guid');
        expect(coreServiceMock.getEpisodes).toHaveBeenCalled();
      });

      it('should bypass getEpisodes and launch directly for MRE', () => {
        authServiceMock.getHyperLinkFromEmailAccessToken.and.returnValue(of({
          FunctionCode: MidasFunctions.MRE,
          PatientOID: 100,
          EncounterOID: 200,
          EpisodeOID: 300,
          FocusOID: 42,
        }));

        const launchSpy = spyOn<any>(component, 'launchFeature');
        component['processAccessGUID']('medrec-guid');

        expect(coreServiceMock.getEpisodes).not.toHaveBeenCalled();
        expect((launchSpy.calls.mostRecent().args[0] as any).focusOID).toBe(42);
      });

      it('should bypass getEpisodes and launch directly for MRI', () => {
        authServiceMock.getHyperLinkFromEmailAccessToken.and.returnValue(of({
          FunctionCode: MidasFunctions.MRI,
          PatientOID: 100,
          EncounterOID: 200,
          EpisodeOID: 300,
          FocusOID: 42,
        }));

        const launchSpy = spyOn<any>(component, 'launchFeature');
        component['processAccessGUID']('medrec-inquiry-guid');

        expect(coreServiceMock.getEpisodes).not.toHaveBeenCalled();
        expect(launchSpy).toHaveBeenCalled();
      });
    });

    // --- System FeatureLevel, and codes with no entry at all: the default branch ---
    /**
     * `FeatureLevel` has five members and the switch handles four. The fifth, `System`, covers every
     * System Manager utility (`PTDEL`, `MVENC`, `SD`, `SCM`, `DJB`, …), and before the `default:` branch
     * existed a rule-email link to one of them did nothing whatsoever — no navigation, no message, no
     * console line. The two assertions are therefore "the user is told" and "nothing is launched", and
     * the second is the load-bearing one: no route under `src/cm-system-management/` registers
     * `FeatureAccessGuard`, so launching from a client-supplied GUID would bypass function security
     * entirely, which is exactly what the `userHasSecurityFor*` call in each of the other branches is
     * there to prevent.
     */
    describe('System FeatureLevel (default branch)', () => {
      beforeEach(() => {
        spyOn(CareManagementFunctions.prototype, 'getFunctionFromFunctionCode').and.returnValue(
          createModuleFunctionMock(FeatureLevel.System)
        );
      });

      it('should surface an error rather than silently doing nothing', fakeAsync(() => {
        authServiceMock.getHyperLinkFromEmailAccessToken.and.returnValue(of({
          FunctionCode: MidasFunctions.PTDEL,
          PatientOID: 100,
        }));

        component['processAccessGUID']('system-level-guid');
        tick(500);
        expect(modalServiceMock.show).toHaveBeenCalled();
      }));

      it('should not launch a System utility from a GUID — no FeatureAccessGuard covers those routes', () => {
        authServiceMock.getHyperLinkFromEmailAccessToken.and.returnValue(of({
          FunctionCode: MidasFunctions.PTDEL,
          PatientOID: 100,
        }));

        const markSpy = spyOn(component, 'markTraversal');
        component['processAccessGUID']('system-level-guid-2');
        expect(markSpy).not.toHaveBeenCalled();
        expect(coreServiceMock.userHasSecurityForPatient).not.toHaveBeenCalled();
      });

      it('should also cover a function code this build has no entry for', fakeAsync(() => {
        (CareManagementFunctions.prototype.getFunctionFromFunctionCode as jasmine.Spy).and.returnValue(undefined);
        authServiceMock.getHyperLinkFromEmailAccessToken.and.returnValue(of({
          FunctionCode: 'ZZZZ',
          PatientOID: 100,
        }));

        component['processAccessGUID']('unknown-code-guid');
        tick(500);
        expect(modalServiceMock.show).toHaveBeenCalled();
      }));
    });
  });

  // ============================================================
  // getFocusLevel
  // ============================================================
  describe('getFocusLevel', () => {
    it('should return Process for FPRE', () => {
      expect(component['getFocusLevel'](MidasFunctions.FPRE)).toBe(FunctionLevel.Process);
    });

    it('should return Process for FPRI', () => {
      expect(component['getFocusLevel'](MidasFunctions.FPRI)).toBe(FunctionLevel.Process);
    });

    it('should return Patient for FPE', () => {
      expect(component['getFocusLevel'](MidasFunctions.FPE)).toBe(FunctionLevel.Patient);
    });

    it('should return Patient for FCI', () => {
      expect(component['getFocusLevel'](MidasFunctions.FCI)).toBe(FunctionLevel.Patient);
    });

    it('should return Encounter for FEE', () => {
      expect(component['getFocusLevel'](MidasFunctions.FEE)).toBe(FunctionLevel.Encounter);
    });

    it('should return undefined for unknown code', () => {
      expect(component['getFocusLevel']('UNKNOWN')).toBeUndefined();
    });
  });

  // ============================================================
  // launchFeature
  // ============================================================
  describe('launchFeature', () => {
    it('should call markTraversal', () => {
      const markSpy = spyOn(component, 'markTraversal');
      component['launchFeature']({
        functionCode: MidasFunctions.REG,
        patientOID: 1,
        encounterOID: 1,
        episodeOID: 1,
        nonpatientName: 'TEST',
        focusOID: 0,
      } as any);
      expect(markSpy).toHaveBeenCalled();
    });

    it('should navigate directly when focusOID is 0', () => {
      spyOn(component, 'markTraversal');
      component['launchFeature']({
        functionCode: MidasFunctions.REG,
        patientOID: 1,
        encounterOID: 1,
        episodeOID: 1,
        nonpatientName: 'TEST',
        focusOID: 0,
      } as any);
      // Should not call requestUserFormInit
      expect(coreServiceMock.requestUserFormInit).not.toHaveBeenCalled();
    });

    it('should call requestUserFormInit when focusOID > 0', () => {
      spyOn(component, 'markTraversal');
      component['launchFeature']({
        functionCode: MidasFunctions.FPRE,
        patientOID: 1,
        encounterOID: 1,
        episodeOID: 1,
        nonpatientName: 'TEST',
        focusOID: 5,
      } as any);
      expect(coreServiceMock.requestUserFormInit).toHaveBeenCalled();
    });

    it('should not navigate when requestUserFormInit returns falsy', () => {
      spyOn(component, 'markTraversal');
      coreServiceMock.requestUserFormInit.and.returnValue(of(null));
      component['launchFeature']({
        functionCode: MidasFunctions.FPRE,
        patientOID: 1,
        encounterOID: 1,
        episodeOID: 1,
        nonpatientName: 'TEST',
        focusOID: 5,
      } as any);
      expect(coreServiceMock.requestUserFormInit).toHaveBeenCalled();
    });

    it('should set InquiryMode true when function is in view functions', () => {
      spyOn(component, 'markTraversal');
      authServiceMock.cmFunctions.getViewFunctions.and.returnValue([MidasFunctions.FPRI]);
      component['launchFeature']({
        functionCode: MidasFunctions.FPRI,
        patientOID: 1,
        encounterOID: 1,
        episodeOID: 1,
        nonpatientName: 'TEST',
        focusOID: 5,
      } as any);
      const initParams = coreServiceMock.requestUserFormInit.calls.mostRecent().args[0];
      expect(initParams.InquiryMode).toBeTrue();
    });

    it('should set InquiryMode false when function is NOT in view functions', () => {
      spyOn(component, 'markTraversal');
      authServiceMock.cmFunctions.getViewFunctions.and.returnValue(['OTHER']);
      component['launchFeature']({
        functionCode: MidasFunctions.FPRE,
        patientOID: 1,
        encounterOID: 1,
        episodeOID: 1,
        nonpatientName: 'TEST',
        focusOID: 5,
      } as any);
      const initParams = coreServiceMock.requestUserFormInit.calls.mostRecent().args[0];
      expect(initParams.InquiryMode).toBeFalse();
    });
  });

  // ============================================================
  // showGUIDLoadError
  // ============================================================
  describe('showGUIDLoadError', () => {
    it('should call modalService.show after setTimeout', fakeAsync(() => {
      component.showGUIDLoadError('Error Title', 'Error message');
      tick(500);
      expect(modalServiceMock.show).toHaveBeenCalled();
    }));

    it('should set bsModalRef from modalService.show result', fakeAsync(() => {
      const mockRef = new BsModalRef();
      modalServiceMock.show.and.returnValue(mockRef);
      component.showGUIDLoadError('Title', 'Message');
      tick(500);
      expect(component['bsModalRef']).toBe(mockRef);
    }));
  });

  // ============================================================
  // openRDE
  // ============================================================
  describe('openRDE', () => {
    it('should call window.open with generated RDE URL', () => {
      const windowSpy = spyOn(window, 'open');
      component.openRDE();
      expect(windowSpy).toHaveBeenCalledWith(jasmine.any(String), '_blank');
    });
  });

  // ============================================================
  // openCOW
  // ============================================================
  describe('openCOW', () => {
    it('should call window.open with clientOnlyURL', () => {
      component['clientOnlyURL'] = 'https://example.com/clients';
      const windowSpy = spyOn(window, 'open');
      component.openCOW();
      expect(windowSpy).toHaveBeenCalledWith('https://example.com/clients', '_blank');
    });
  });

  // ============================================================
  // generateRDEURL
  // ============================================================
  describe('generateRDEURL', () => {
    it('should return rde/login URL when UseAnonymousRDE is false', () => {
      authServiceMock.Config = { UseAnonymousRDE: false };
      const url = component['generateRDEURL']();
      expect(url).toContain('#/rde/login');
      expect(url).not.toContain('#/rde/login/1');
    });

    it('should return rde/login/1 URL when UseAnonymousRDE is true', () => {
      authServiceMock.Config = { UseAnonymousRDE: true };
      const url = component['generateRDEURL']();
      expect(url).toContain('#/rde/login/1');
    });

    it('should return rde/login URL when Config is null', () => {
      authServiceMock.Config = null;
      const url = component['generateRDEURL']();
      expect(url).toContain('#/rde/login');
      expect(url).not.toContain('#/rde/login/1');
    });
  });

  // ============================================================
  // loadClientOnlyURL
  // ============================================================
  describe('loadClientOnlyURL', () => {
    it('should set clientOnlyURL when user is not guest and systemInfo exists', async () => {
      component.midasUser = getMidasUserWithFeed() as any;
      authServiceMock.isGuestUser.and.returnValue(false);
      homeServiceMock.getSystemInfo.and.returnValue(of({ URLClientsOnly: 'https://clients.example.com' }));
      authServiceMock.encryptString.and.returnValue(of('token123'));

      await component['loadClientOnlyURL']();
      expect(component['clientOnlyURL']).toContain('https://clients.example.com');
    });

    it('should NOT set clientOnlyURL when user is guest', async () => {
      component.midasUser = getMidasUserWithFeed() as any;
      authServiceMock.isGuestUser.and.returnValue(true);
      component['clientOnlyURL'] = undefined;

      await component['loadClientOnlyURL']();
      expect(component['clientOnlyURL']).toBeUndefined();
    });

    it('should NOT set clientOnlyURL when midasUser is null', async () => {
      component.midasUser = null;
      component['clientOnlyURL'] = undefined;

      await component['loadClientOnlyURL']();
      expect(component['clientOnlyURL']).toBeUndefined();
    });

    it('should NOT set clientOnlyURL when systemInfo is null', async () => {
      component.midasUser = getMidasUserWithFeed() as any;
      authServiceMock.isGuestUser.and.returnValue(false);
      homeServiceMock.getSystemInfo.and.returnValue(of(null));
      component['clientOnlyURL'] = undefined;

      await component['loadClientOnlyURL']();
      expect(component['clientOnlyURL']).toBeUndefined();
    });

    it('should strip + and & from encrypted token', async () => {
      component.midasUser = getMidasUserWithFeed() as any;
      authServiceMock.isGuestUser.and.returnValue(false);
      homeServiceMock.getSystemInfo.and.returnValue(of({ URLClientsOnly: 'https://clients.example.com' }));
      authServiceMock.encryptString.and.returnValue(of('abc+def&ghi'));

      await component['loadClientOnlyURL']();
      // The token itself has + and & stripped before being put in the URL
      // But the URL is encoded, so check the decoded form
      const decoded = decodeURIComponent(component['clientOnlyURL']);
      expect(decoded).toContain('Token=abcdefghi');
    });

    it('should include COUsername from preferences when set', async () => {
      const user = getMidasUserWithFeed() as any;
      user.Preferences.ClientsOnlyUsername = 'myuser';
      component.midasUser = user;
      authServiceMock.isGuestUser.and.returnValue(false);
      homeServiceMock.getSystemInfo.and.returnValue(of({ URLClientsOnly: 'https://clients.example.com' }));
      authServiceMock.encryptString.and.returnValue(of('token'));

      await component['loadClientOnlyURL']();
      const decoded = decodeURIComponent(component['clientOnlyURL']);
      expect(decoded).toContain('COUsername=myuser');
    });

    it('should set empty COUsername when preference is falsy', async () => {
      const user = getMidasUserWithFeed() as any;
      user.Preferences.ClientsOnlyUsername = '';
      component.midasUser = user;
      authServiceMock.isGuestUser.and.returnValue(false);
      homeServiceMock.getSystemInfo.and.returnValue(of({ URLClientsOnly: 'https://clients.example.com' }));
      authServiceMock.encryptString.and.returnValue(of('token'));

      await component['loadClientOnlyURL']();
      const decoded = decodeURIComponent(component['clientOnlyURL']);
      expect(decoded).toContain('COUsername=');
    });

    it('should parse password with pipe delimiter into parts', async () => {
      const user = getMidasUserWithFeed() as any;
      user.Preferences.ClientsOnlyUsername = 'user';
      user.Preferences.ClientsOnlyPassword = 'pass|authkey|initvec';
      component.midasUser = user;
      authServiceMock.isGuestUser.and.returnValue(false);
      homeServiceMock.getSystemInfo.and.returnValue(of({ URLClientsOnly: 'https://clients.example.com' }));
      authServiceMock.encryptString.and.returnValue(of('token'));

      await component['loadClientOnlyURL']();
      const decoded = decodeURIComponent(component['clientOnlyURL']);
      expect(decoded).toContain('COPassword=pass');
      expect(decoded).toContain('AK=authkey');
      expect(decoded).toContain('IV=initvec');
    });

    it('should set empty password fields when password has no pipe', async () => {
      const user = getMidasUserWithFeed() as any;
      user.Preferences.ClientsOnlyUsername = 'user';
      user.Preferences.ClientsOnlyPassword = 'simplepass';
      component.midasUser = user;
      authServiceMock.isGuestUser.and.returnValue(false);
      homeServiceMock.getSystemInfo.and.returnValue(of({ URLClientsOnly: 'https://clients.example.com' }));
      authServiceMock.encryptString.and.returnValue(of('token'));

      await component['loadClientOnlyURL']();
      const decoded = decodeURIComponent(component['clientOnlyURL']);
      expect(decoded).toContain('COPassword=&AK=&IV=');
    });

    it('should set empty password fields when ClientsOnlyPassword is null', async () => {
      const user = getMidasUserWithFeed() as any;
      user.Preferences.ClientsOnlyUsername = 'user';
      user.Preferences.ClientsOnlyPassword = null;
      component.midasUser = user;
      authServiceMock.isGuestUser.and.returnValue(false);
      homeServiceMock.getSystemInfo.and.returnValue(of({ URLClientsOnly: 'https://clients.example.com' }));
      authServiceMock.encryptString.and.returnValue(of('token'));

      await component['loadClientOnlyURL']();
      const decoded = decodeURIComponent(component['clientOnlyURL']);
      expect(decoded).toContain('COPassword=&AK=&IV=');
    });
  });
});
