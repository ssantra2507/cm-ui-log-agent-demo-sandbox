import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { FocusSearchComponent } from './focus-search.component';
import { ActivatedRoute, Router } from '@angular/router';
import { CoreService as ApiCoreService } from 'projects/cm-midas-api/api/core.service';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { Idle, IdleExpiry } from '@ng-idle/core';
import { Keepalive } from '@ng-idle/keepalive';
import { ToastrService } from 'ngx-toastr';
import { AuthService, HomeService } from 'projects/cm-midas-api';
import { DictionaryService, OpenitemsService, PatientService } from 'src/cm-services/public-api';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { DictLookupResults, FocusDefnType, MidasFunctions } from 'projects/cm-midas-api';
import { of, Subject, throwError } from 'rxjs';
import { ToastrModule } from 'ngx-toastr';
import { HelpService } from 'src/cm-help/service/help.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { NgxSpinnerService } from 'ngx-spinner';
import { Location } from '@angular/common';
import { MidasUser } from 'src/cm-model/user';
import { CoreService } from 'src/cm-services/core/core.service';

describe('FocusSearchComponent', () => {
  let component: FocusSearchComponent;
  let fixture: ComponentFixture<FocusSearchComponent>;
  let helpService: jasmine.SpyObj<HelpService>;
  let dictService: jasmine.SpyObj<DictionaryService>;
  let coreService: any; // Using 'any' to allow dynamic properties like closePill, requestUserFormGet, etc.
  let authService: jasmine.SpyObj<AuthenticationService>;
  let openItemsService: jasmine.SpyObj<OpenitemsService>;
  let patientService: jasmine.SpyObj<PatientService>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let router: jasmine.SpyObj<Router>;
  let toastService: jasmine.SpyObj<ToastNotificationService>;
  let spinner: jasmine.SpyObj<NgxSpinnerService>;
  let location: jasmine.SpyObj<Location>;
  let sessionStorage: jasmine.SpyObj<SessionStorageService>;

  const mockMidasUser: MidasUser = {
    SessionID: 12345,
    UserOID: 1,
    OID: 1,
    FirstName: 'Test',
    LastName: 'User',
    UserName: 'testuser',
    AuthFunctions: [
      { FuncCode: 'ANGFE' as MidasFunctions, SecurityLevel: 1 },
      { FuncCode: 'ANGFI' as MidasFunctions, SecurityLevel: 1 },
    ],
    AuthFunctionsObj: {},
    WorklistFunctionsObj: {},
  } as MidasUser;

  class MockExpiry extends IdleExpiry {
    public lastDate: Date;
    public mockNow: Date;

    last(value?: Date): Date {
      if (value !== void 0) {
        this.lastDate = value;
      }
      return this.lastDate;
    }

    now(): Date {
      return this.mockNow || new Date();
    }
  }

  beforeEach(async () => {
    const helpServiceSpy = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);
    const dictServiceSpy = jasmine.createSpyObj('DictionaryService', [
      'getDictionary',
      'getBatch',
      'updateFavoriteList',
    ]);
    const apiCoreServiceSpy = jasmine.createSpyObj('ApiCoreService', [
      'getUserForm',
      'getEpisodes',
      'userFormInit',
    ]);
    const coreServiceSpy: any = jasmine.createSpyObj('CoreService', [
      'requestUserFormGet',
      'requestUserFormInit',
      'getEpisodes',
    ]);
    coreServiceSpy.closePill = new Subject();

    const authServiceSpy = jasmine.createSpyObj('AuthenticationService', [
      'getUser',
      'hasFunctionOrWorklistFunctionSecurity',
    ]);
    const openItemsServiceSpy = jasmine.createSpyObj('OpenitemsService', [
      'setItemRoute',
      'registerItem',
      'removeItem',
      'getItemIndexByProp',
      'getItem',
      'getItemList',
      'selectItem',
      'getTraversalIndex',
      'getItemProp',
      'getPreviousAvailablePill',
    ]);
    openItemsServiceSpy.pillCloseEvent = new Subject();
    openItemsServiceSpy.accessArray = [];

    const patientServiceSpy = jasmine.createSpyObj('PatientService', ['clearPatient']);
    const modalServiceSpy = jasmine.createSpyObj('BsModalService', ['show', 'hide', 'getModalsCount'], {
      onHidden: new Subject(),
    });
    const routerSpy = jasmine.createSpyObj('Router', ['navigate'], { url: '/test-route' });
    const toastServiceSpy = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);
    const spinnerSpy = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide']);
    const locationSpy = jasmine.createSpyObj('Location', ['back']);
    const sessionStorageSpy = jasmine.createSpyObj('SessionStorageService', [
      'getItemAsValue',
      'getItemAsString',
      'setItem',
      'removeItem',
    ]);

    authServiceSpy.getUser.and.returnValue(mockMidasUser);
    openItemsServiceSpy.registerItem.and.returnValue(0);
    openItemsServiceSpy.getItem.and.returnValue(null);
    openItemsServiceSpy.getItemList.and.returnValue([]);
    openItemsServiceSpy.getItemIndexByProp.and.returnValue(-1);
    openItemsServiceSpy.getTraversalIndex.and.returnValue(-1);
    openItemsServiceSpy.getItemProp.and.returnValue('/home');
    openItemsServiceSpy.getPreviousAvailablePill.and.returnValue(0);
    modalServiceSpy.getModalsCount.and.returnValue(0);
    sessionStorageSpy.getItemAsValue.and.returnValue(null);

    // Set up default return values for API methods
    apiCoreServiceSpy.getUserForm.and.returnValue(of({ Type: 'Encounter' }));
    apiCoreServiceSpy.getEpisodes.and.returnValue(of({ Episodes: [] }));
    apiCoreServiceSpy.userFormInit.and.returnValue(of({ PatientOID: 1, EncounterOID: 1, EpisodeOID: 1 }));

    // Make coreService methods delegate to apiCoreService
    coreServiceSpy.requestUserFormGet.and.callFake((params) => apiCoreServiceSpy.getUserForm(params));
    coreServiceSpy.getEpisodes.and.callFake((...args) => apiCoreServiceSpy.getEpisodes(...args));
    coreServiceSpy.requestUserFormInit.and.callFake((params) => apiCoreServiceSpy.userFormInit(params));

    await TestBed.configureTestingModule({
      imports: [
        FocusSearchComponent,
        HttpClientTestingModule,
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
        { provide: DictionaryService, useValue: dictServiceSpy },
        { provide: HelpService, useValue: helpServiceSpy },
        { provide: ApiCoreService, useValue: apiCoreServiceSpy },
        { provide: CoreService, useValue: coreServiceSpy },
        { provide: AuthenticationService, useValue: authServiceSpy },
        { provide: OpenitemsService, useValue: openItemsServiceSpy },
        { provide: PatientService, useValue: patientServiceSpy },
        { provide: BsModalService, useValue: modalServiceSpy },
        { provide: Router, useValue: routerSpy },
        { provide: ToastNotificationService, useValue: toastServiceSpy },
        { provide: NgxSpinnerService, useValue: spinnerSpy },
        { provide: Location, useValue: locationSpy },
        { provide: SessionStorageService, useValue: sessionStorageSpy },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: {
                get: jasmine.createSpy().and.callFake((param: string) => {
                  const params = {
                    FunctionCode: 'ANGFE',
                    EncounterOID: '1',
                    PatientOID: '1',
                    FormOID: '1',
                    EpisodeOID: '1',
                  };
                  return params[param] || null;
                }),
              },
            },
          },
        },
        { provide: HomeService, useValue: {} },
        { provide: AuthService, useValue: authServiceSpy },
        { provide: BsModalRef, useValue: jasmine.createSpyObj('BsModalRef', ['hide']) },
        Idle,
        { provide: IdleExpiry, useClass: MockExpiry },
        Keepalive,
      ],
    }).compileComponents();

    helpService = TestBed.inject(HelpService) as jasmine.SpyObj<HelpService>;
    dictService = TestBed.inject(DictionaryService) as jasmine.SpyObj<DictionaryService>;
    coreService = TestBed.inject(CoreService) as any;
    authService = TestBed.inject(AuthenticationService) as jasmine.SpyObj<AuthenticationService>;
    openItemsService = TestBed.inject(OpenitemsService) as jasmine.SpyObj<OpenitemsService>;
    patientService = TestBed.inject(PatientService) as jasmine.SpyObj<PatientService>;
    modalService = TestBed.inject(BsModalService) as jasmine.SpyObj<BsModalService>;
    router = TestBed.inject(Router) as jasmine.SpyObj<Router>;
    toastService = TestBed.inject(ToastNotificationService) as jasmine.SpyObj<ToastNotificationService>;
    spinner = TestBed.inject(NgxSpinnerService) as jasmine.SpyObj<NgxSpinnerService>;
    location = TestBed.inject(Location) as jasmine.SpyObj<Location>;
    sessionStorage = TestBed.inject(SessionStorageService) as jasmine.SpyObj<SessionStorageService>;

    dictService.getDictionary.and.returnValue(
      of({
        Results: { Dict: [] },
        PageCount: 1,
        NumResults: 0,
        WorkID: 123,
        CurrentPage: 1,
      } as any)
    );
  });

  function createComponent(): void {
    fixture = TestBed.createComponent(FocusSearchComponent);
    component = fixture.componentInstance;
    component.addlParams = { PageSize: 10 };
    // Don't call detectChanges automatically
  }

  afterEach(() => {
    if (fixture) {
      fixture.destroy();
      fixture = null;
      component = null;
    }
  });

  it('should create', () => {
    createComponent();
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should initialize component properties', () => {
      createComponent();
      fixture.detectChanges();

      expect(authService.getUser).toHaveBeenCalled();
      expect(component.midasUser).toEqual(mockMidasUser);
      expect(component.functionCode).toBe('ANGFE');
    });

    it('should call handlePermissions', () => {
      createComponent();
      spyOn(component, 'handlePermissions');
      component.ngOnInit();

      expect(component.handlePermissions).toHaveBeenCalled();
    });

    it('should append user OID to userFocusPermissions', () => {
      createComponent();
      component.ngOnInit();

      expect(component.userFocusPermissions).toContain('^1');
    });

    it('should clear patient', () => {
      createComponent();
      component.ngOnInit();

      expect(patientService.clearPatient).toHaveBeenCalled();
    });

    it('should call initializePageTracking when SessionID exists', () => {
      createComponent();
      spyOn(component, 'initializePageTracking');
      component.ngOnInit();

      expect(component.initializePageTracking).toHaveBeenCalledWith({
        FunctionCode: 'ANGFE',
        EncounterOID: '1',
        PatientOID: '1',
        FormOID: '1',
        EpisodeOID: '1',
      });
    });

    it('should show spinner', () => {
      createComponent();
      component.ngOnInit();

      expect(spinner.show).toHaveBeenCalled();
    });

    it('should call loadDictionaryData when no Input and PageSize is 10', () => {
      createComponent();
      spyOn(component, 'loadDictionaryData');
      component.addlParams = { Input: '', PageSize: 10 };
      component.ngOnInit();

      expect(component.loadDictionaryData).toHaveBeenCalled();
    });

    it('should call searchDictionary when currentPage is 1 and pageSize exists', () => {
      createComponent();
      component.currentPage = 1;
      component.pageSize = 20;
      component.searchId = 'test'; // Set searchId so addlParams.Input gets set in ngOnInit
      spyOn(component, 'searchDictionary');
      component.ngOnInit();

      expect(component.searchDictionary).toHaveBeenCalled();
    });

    it('should call getBatch when pageWorkId exists', (done) => {
      createComponent();
      component.pageWorkId = 456;
      component.currentPage = 2;
      dictService.getBatch.and.returnValue(
        of({
          Results: { Dict: [{ OID: 1, Name: 'Test' }] },
          ColumnHeaders: ['Name'],
          PageCount: 5,
          NumResults: 50,
          WorkID: 456,
          CurrentPage: 2,
        } as any)
      );

      component.ngOnInit();

      setTimeout(() => {
        expect(dictService.getBatch).toHaveBeenCalledWith('page', 456, 2);
        expect(component.rowDatas).toBeDefined();
        done();
      }, 10);
    });

    it('should subscribe to closePill event', (done) => {
      createComponent();
      spyOn(component, 'purgeSelf');
      component.ngOnInit();

      coreService.closePill.next(true);

      setTimeout(() => {
        expect(component.purgeSelf).toHaveBeenCalled();
        done();
      }, 10);
    });
  });

  describe('ngOnDestroy', () => {
    beforeEach(() => {
      createComponent();
    });

    it('should save data to session storage', () => {
      spyOn(component, 'saveDataToSessionStorage');
      component.ngOnDestroy();

      expect(component.saveDataToSessionStorage).toHaveBeenCalled();
    });

    it('should clear patient', () => {
      component.ngOnDestroy();

      expect(patientService.clearPatient).toHaveBeenCalled();
    });

    it('should close all modals', () => {
      spyOn(component, 'closeAllModals');
      component.ngOnDestroy();

      expect(component.closeAllModals).toHaveBeenCalled();
    });

    it('should hide spinner', () => {
      component.ngOnDestroy();

      expect(spinner.hide).toHaveBeenCalled();
    });

    it('should not save data when user is logged out', () => {
      authService.getUser.and.returnValue(null);
      spyOn(component, 'saveDataToSessionStorage');
      component.ngOnDestroy();

      expect(component.saveDataToSessionStorage).not.toHaveBeenCalled();
    });
  });

  describe('initializePageTracking', () => {
    beforeEach(() => {
      createComponent();
    });

    it('should update open items tabs and set up local variables', () => {
      const parameters = { FunctionCode: 'test' };
      spyOn(component, 'getOrInitializePill').and.returnValue(false);

      component.initializePageTracking(parameters);

      expect(component.getOrInitializePill).toHaveBeenCalled();
    });

    it('should restore data from storage when available', () => {
      const storedData: any = {
        searchId: 'test',
        rowDatas: [{ OID: 1 }],
        pageSize: 20,
        currentPage: 2,
        pageWorkId: 456,
      };
      spyOn(component, 'getOrInitializePill').and.returnValue(true);
      spyOn(component, 'getStoredData').and.returnValue(storedData);

      component.initializePageTracking({ FunctionCode: 'ANGFE' });

      expect(component.searchId).toBe('test');
      expect(component.pageSize).toBe(20);
      expect(component.currentPage).toBe(2);
      expect(component.pageWorkId).toBe(456);
      expect(openItemsService.setItemRoute).toHaveBeenCalled();
    });

    it('should subscribe to pillCloseEvent', (done) => {
      spyOn(component, 'getOrInitializePill').and.returnValue(true);
      spyOn(component, 'closeForm');
      component.footerItemIndex = 5;

      component.initializePageTracking({ FunctionCode: 'ANGFE' });

      setTimeout(() => {
        openItemsService.pillCloseEvent.next({ id: 5 });

        setTimeout(() => {
          expect(component.closeForm).toHaveBeenCalled();
          done();
        }, 10);
      }, 10);
    });
  });

  describe('closeForm', () => {
    beforeEach(() => {
      createComponent();
    });

    it('should call purgeSelf and navigate to return route', () => {
      spyOn(component, 'purgeSelf');
      spyOn(component, 'getReturnRoute').and.returnValue('/home');

      component.closeForm();

      expect(component.purgeSelf).toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalledWith(['/home']);
    });
  });

  describe('handlePermissions', () => {
    beforeEach(() => {
      createComponent();
    });

    it('should add E permission for ANGFE with FEE access', () => {
      component.functionCode = 'ANGFE';
      authService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);

      component.handlePermissions();

      expect(component.userFocusPermissions).toContain('E,');
    });

    it('should add P permission for ANGFE with FPE access', () => {
      component.functionCode = 'ANGFE';
      authService.hasFunctionOrWorklistFunctionSecurity.and.callFake((func) => func === MidasFunctions.FPE);

      component.handlePermissions();

      expect(component.userFocusPermissions).toContain('P,');
    });

    it('should add P and E permissions for ANGFE with FCI access when FPE not available', () => {
      component.functionCode = 'ANGFE';
      authService.hasFunctionOrWorklistFunctionSecurity.and.callFake((func) => func === MidasFunctions.FCI);

      component.handlePermissions();

      expect(component.userFocusPermissions).toContain('P,');
      expect(component.userFocusPermissions).toContain('E,');
    });

    it('should add PR permission for ANGFE with FPRE access', () => {
      component.functionCode = 'ANGFE';
      authService.hasFunctionOrWorklistFunctionSecurity.and.callFake((func) => func === MidasFunctions.FPRE);

      component.handlePermissions();

      expect(component.userFocusPermissions).toContain('PR,');
    });

    it('should add PR permission for ANGFE with FPRI access when FPRE not available', () => {
      component.functionCode = 'ANGFE';
      authService.hasFunctionOrWorklistFunctionSecurity.and.callFake((func) => func === MidasFunctions.FPRI);

      component.handlePermissions();

      expect(component.userFocusPermissions).toContain('PR,');
    });

    it('should add P and E permissions for ANGFI with FCI access', () => {
      component.functionCode = 'ANGFI';
      authService.hasFunctionOrWorklistFunctionSecurity.and.callFake((func) => func === MidasFunctions.FCI);

      component.handlePermissions();

      expect(component.userFocusPermissions).toContain('P,');
      expect(component.userFocusPermissions).toContain('E,');
    });

    it('should add PR permission for ANGFI with FPRI access', () => {
      component.functionCode = 'ANGFI';
      authService.hasFunctionOrWorklistFunctionSecurity.and.callFake((func) => func === MidasFunctions.FPRI);

      component.handlePermissions();

      expect(component.userFocusPermissions).toContain('PR,');
    });

    it('should not add duplicate permissions', () => {
      component.functionCode = 'ANGFE';
      component.userFocusPermissions = 'E,';
      authService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);

      component.handlePermissions();

      const count = (component.userFocusPermissions.match(/E,/g) || []).length;
      expect(count).toBe(1);
    });
  });

  describe('getDataToStore', () => {
    beforeEach(() => {
      createComponent();
    });

    it('should return current component state', () => {
      component.searchId = 'test123';
      component.rowDatas = [{ OID: 1 }];
      component.pageSize = 25;
      component.currentPage = 3;
      component.paging = { WorkID: 789 } as any;

      const result: any = component['getDataToStore']();

      expect(result).toEqual({
        searchId: 'test123',
        rowDatas: [{ OID: 1 }],
        pageSize: 25,
        currentPage: 3,
        pageWorkId: 789,
      } as any);
    });
  });

  describe('isPageSizeValid', () => {
    beforeEach(() => {
      createComponent();
    });

    it('should return 10 when pageSize is NaN', () => {
      component.pageSize = NaN;

      expect(component.isPageSizeValid()).toBe(10);
    });

    it('should return pageSize when valid', () => {
      component.pageSize = 25;

      expect(component.isPageSizeValid()).toBe(25);
    });
  });

  describe('customSort', () => {
    beforeEach(() => {
      createComponent();
      component.rowDatas = [
        { OID: 1, Name: 'Zebra' },
        { OID: 2, Name: 'Apple' },
      ];
    });

    it('should update sortField and sortOrder', () => {
      const event: any = { field: 'Name', order: 1 };
      component.sortOrder = 1;

      component.customSort(event);

      expect(component.sortField).toBe('Name');
      expect(component.sortOrder).toBe(-1);
    });

    it('should toggle sortOrder from -1 to 1', () => {
      const event: any = { field: 'Name', order: -1 };
      component.sortOrder = -1;

      component.customSort(event);

      expect(component.sortOrder).toBe(1);
    });
  });

  describe('loadDictionaryData', () => {
    beforeEach(() => {
      createComponent();
    });

    it('should call getDictionary with correct parameters', () => {
      const addlParams = { PageSize: 20, FromFocusList: true };
      component.userFocusPermissions = 'E,P,^1';

      component.loadDictionaryData(addlParams);

      expect(dictService.getDictionary).toHaveBeenCalledWith(
        component.dictionary,
        jasmine.objectContaining({
          FilterParameter: 'E,P,^1',
          FromFocusList: true,
        })
      );
    });

    it('should update rowDatas and paging from response', () => {
      dictService.getDictionary.and.returnValue(
        of({
          Results: { Dict: [{ OID: 1, Name: 'Test' }] },
          PageCount: 5,
          NumResults: 50,
          WorkID: 123,
          CurrentPage: 1,
        } as any)
      );

      component.loadDictionaryData({ PageSize: 10 });

      expect(component.rowDatas).toEqual([{ OID: 1, Name: 'Test' }]);
      expect(component.paging.TotalBatches).toBe(5);
      expect(component.paging.TotalCases).toBe(50);
      expect(component.paging.WorkID).toBe(123);
    });
  });

  describe('searchDictionary', () => {
    beforeEach(() => {
      createComponent();
      component.addlParams = { Input: 'test', PageSize: 10 };
    });

    it('should clear Input when event is null', () => {
      spyOn(component, 'loadDictionaryData');

      component.searchDictionary(10, null);

      expect(component.addlParams.Input).toBe('');
    });

    it('should set currentPage to 1', () => {
      component.currentPage = 5;
      spyOn(component, 'loadDictionaryData');

      component.searchDictionary(10, 'search');

      expect(component.currentPage).toBe(1);
    });

    it('should call loadDictionaryData with correct parameters', () => {
      spyOn(component, 'loadDictionaryData');
      spyOn<any>(component, 'buildSearchQuery').and.returnValue('[test');

      component.searchDictionary(20, 'test');

      expect(component.loadDictionaryData).toHaveBeenCalledWith(
        jasmine.objectContaining({
          PageSize: 20,
          Input: '[test',
        })
      );
    });

    it('should use containsSearch nativeElement value when event is not provided', () => {
      component.containsSearch = { nativeElement: { value: 'search-value' } } as any;
      spyOn(component, 'loadDictionaryData');
      spyOn<any>(component, 'buildSearchQuery').and.returnValue('[search-value');

      component.searchDictionary(10);

      expect(component['buildSearchQuery']).toHaveBeenCalledWith(component.addlParams, 'search-value');
    });

    it('should set sortOrder to null when no event or containsSearch value', () => {
      component.containsSearch = undefined;
      component.sortOrder = 1;
      spyOn(component, 'loadDictionaryData');

      component.searchDictionary(10, null);

      expect(component.sortOrder).toBeNull();
    });
  });

  describe('buildSearchQuery', () => {
    beforeEach(() => {
      createComponent();
    });

    it('should use additionalParameters.Input when present', () => {
      const result = component['buildSearchQuery']({ Input: 'test' }, null);

      expect(result).toBe('[test');
    });

    it('should build query from dictContains when additionalParameters.Input is empty', () => {
      const result = component['buildSearchQuery']({ Input: '' }, 'value');

      expect(result).toBe('[value');
    });

    it('should add opening bracket if dictContains does not start with one', () => {
      const result = component['buildSearchQuery']({ Input: '' }, 'test');

      expect(result).toBe('[test');
    });

    it('should trim dictContains value', () => {
      const result = component['buildSearchQuery']({ Input: '' }, '  test  ');

      expect(result).toBe('[test');
    });

    it('should set searchId to dictContains value', () => {
      component['buildSearchQuery']({}, 'mySearch');

      expect(component.searchId).toBe('mySearch');
    });

    it('should return empty string when both parameters are null', () => {
      const result = component['buildSearchQuery'](null, null);

      expect(result).toBe('');
    });
  });

  describe('loadHelpDocument', () => {
    beforeEach(() => {
      createComponent();
    });

    it('should call helpService with correct topic', () => {
      component.loadHelpDocument();

      expect(helpService.loadHelpDocument).toHaveBeenCalledWith('FocusStudy_SelectingFocus');
    });
  });

  describe('onPageChange', () => {
    beforeEach(() => {
      createComponent();
      component.paging = { WorkID: 123 } as any;
    });

    it('should update pageEvent, pageSize, startPage, and currentPage', () => {
      const event = {
        detail: {
          pageSize: 20,
          page: 3,
          previous: { pageSize: 10 },
        },
      } as CustomEvent<any>;

      spyOn(component, 'searchDictionary');
      component.onPageChange(event);

      expect(component.pageSize).toBe(20);
      expect(component.currentPage).toBe(3);
      expect(component.startPage).toBe(40);
    });

    it('should call searchDictionary when pageSize changes', () => {
      const event = {
        detail: {
          pageSize: 30,
          page: 1,
          previous: { pageSize: 10 },
        },
      } as CustomEvent<any>;

      spyOn(component, 'searchDictionary');
      component.onPageChange(event);

      expect(component.searchDictionary).toHaveBeenCalledWith(30);
    });

    it('should call getBatch when pageSize remains same', () => {
      const event = {
        detail: {
          pageSize: 10,
          page: 2,
          previous: { pageSize: 10 },
        },
      } as CustomEvent<any>;

      dictService.getBatch.and.returnValue(
        of({
          Results: { Dict: [{ OID: 1 }] },
          ColumnHeaders: ['Name'],
        } as any)
      );
      spyOn<any>(component, 'parseDictionary').and.returnValue([{ OID: 1 }]);

      component.onPageChange(event);

      expect(dictService.getBatch).toHaveBeenCalledWith('page', 123, 2);
      expect(component.sortOrder).toBe(1);
    });

    it('should set rowDatas to empty array when getBatch returns null', () => {
      const event = {
        detail: {
          pageSize: 10,
          page: 2,
          previous: { pageSize: 10 },
        },
      } as CustomEvent<any>;

      dictService.getBatch.and.returnValue(of(null));
      component.onPageChange(event);

      expect(component.rowDatas).toEqual([]);
    });

    it('should call updateFavoriteList when filter is ManageFavoritesFunction', () => {
      const event = {
        detail: {
          pageSize: 10,
          page: 2,
          previous: { pageSize: 10 },
        },
      } as CustomEvent<any>;

      component.filter = 'ManageFavoritesFunction';
      dictService.getBatch.and.returnValue(
        of({
          Results: { Dict: [{ OID: 1, Code: '001', Name: 'Test' }] },
          ColumnHeaders: ['Name'],
        } as any)
      );
      spyOn<any>(component, 'parseDictionary').and.returnValue([{ OID: 1 }]);
      dictService.updateFavoriteList.and.returnValue([{ OID: 1 }]);

      component.onPageChange(event);

      expect(dictService.updateFavoriteList).toHaveBeenCalled();
    });
  });

  describe('parseDictionary', () => {
    beforeEach(() => {
      createComponent();
    });

    it('should parse dictionary response correctly', () => {
      const mockResponse: DictLookupResults = {
        Results: {
          Dict: [
            { OID: 1, Name: 'Test1' },
            { OID: 2, Name: 'Test2' },
          ],
        },
        ColumnHeaders: ['Name'],
      } as any;

      spyOn<any>(component, 'parseRowForDisplay').and.callFake((row) => row);
      const result = component.parseDictionary(mockResponse);

      expect(result.length).toBe(2);
      expect(component['parseRowForDisplay']).toHaveBeenCalledTimes(2);
    });
  });

  describe('parseRowForDisplay', () => {
    beforeEach(() => {
      createComponent();
    });

    it('should parse row with OID and headers correctly', () => {
      const dictRow = { OID: 123, Name: 'TestName', Type: 'E' };
      const headers = ['Name', 'Type'];

      const result: any = component.parseRowForDisplay(dictRow, headers);

      expect(result.OID).toBe('123'); // parseRowForDisplay converts OID to string in JSON
      expect(result.Name).toBe('TestName');
      expect(result['Type']).toBe('E');
    });

    it('should handle values with double quotes', () => {
      const dictRow = { OID: 1, Name: 'Test "Quote"' };
      const headers = ['Name'];

      const result = component.parseRowForDisplay(dictRow, headers);

      expect(result.Name).toContain('Quote');
    });

    it('should convert Description to Name via logicalName', () => {
      const dictRow = { OID: 1, Description: 'TestDesc' };
      const headers = ['Description'];
      spyOn(component, 'logicalName').and.callThrough();

      component.parseRowForDisplay(dictRow, headers);

      expect(component.logicalName).toHaveBeenCalledWith('Description');
    });
  });

  describe('logicalName', () => {
    beforeEach(() => {
      createComponent();
    });

    it('should return Name when input is Description', () => {
      expect(component.logicalName('Description')).toBe('Name');
    });

    it('should return same string when not Description', () => {
      expect(component.logicalName('Type')).toBe('Type');
      expect(component.logicalName('Code')).toBe('Code');
    });
  });

  describe('goNext', () => {
    beforeEach(() => {
      createComponent();
      component.modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
      component.uiFunctionCode = 'ANGFE';
      component.cmFunction = { FunctionCode: 'FEE' } as any;
    });

    it('should not proceed when focus OID is 0', () => {
      const event = { OID: 0 };

      component.goNext(event);

      expect(coreService.requestUserFormGet).not.toHaveBeenCalled();
    });

    it('should call requestUserFormGet with correct parameters', () => {
      const event = { OID: 123, Name: 'Test Focus' };
      coreService.requestUserFormGet.and.returnValue(of({ Type: 'Encounter' }));
      spyOn<any>(component, 'getFunctionCodeFromFocusType').and.returnValue(MidasFunctions.FEE);

      component.goNext(event);

      expect(coreService.requestUserFormGet).toHaveBeenCalledWith({
        BasicInfoOnly: true,
        FormOID: 123,
      });
    });

    it('should hide modalRef after requestUserFormGet', (done) => {
      const event = { OID: 123 };
      coreService.requestUserFormGet.and.returnValue(of({ Type: 'Encounter' }));
      spyOn<any>(component, 'getFunctionCodeFromFocusType').and.returnValue(MidasFunctions.FEE);

      component.goNext(event);

      setTimeout(() => {
        expect(component.modalRef.hide).toHaveBeenCalled();
        done();
      }, 10);
    });

    it('should call getFunctionCode for ANGFI', (done) => {
      const event = { OID: 123 };
      component.uiFunctionCode = 'ANGFI';
      coreService.requestUserFormGet.and.returnValue(of({ Type: 'Process' }));
      spyOn<any>(component, 'getFunctionCode').and.returnValue('FPRI');

      component.goNext(event);

      setTimeout(() => {
        expect(component['getFunctionCode']).toHaveBeenCalledWith('Process', 'ANGFI');
        done();
      }, 10);
    });

    it('should show ProcesslookupComponent for FPRE', (done) => {
      const event = { OID: 123 };
      coreService.requestUserFormGet.and.returnValue(of({ Type: 'Process' }));
      spyOn<any>(component, 'getFunctionCodeFromFocusType').and.returnValue(MidasFunctions.FPRE);

      component.goNext(event);

      setTimeout(() => {
        expect(modalService.show).toHaveBeenCalled();
        done();
      }, 10);
    });

    it('should call openFocusForm for FEE with selectedPatient and selectedEncounter', (done) => {
      const event = { OID: 123 };
      component.selectedPatient = { OID: 456 } as any;
      component.selectedEncounter = { OID: 789 } as any;
      coreService.requestUserFormGet.and.returnValue(of({ Type: 'Encounter' }));
      spyOn<any>(component, 'getFunctionCodeFromFocusType').and.returnValue(MidasFunctions.FEE);
      spyOn(component, 'openFocusForm');

      component.goNext(event);

      setTimeout(() => {
        expect(component.openFocusForm).toHaveBeenCalled();
        done();
      }, 10);
    });

    it('should show PatientlookupComponent for FEE without selectedPatient', (done) => {
      const event = { OID: 123 };
      component.selectedPatient = null;
      coreService.requestUserFormGet.and.returnValue(of({ Type: 'Encounter' }));
      spyOn<any>(component, 'getFunctionCodeFromFocusType').and.returnValue(MidasFunctions.FEE);

      component.goNext(event);

      setTimeout(() => {
        expect(modalService.show).toHaveBeenCalled();
        done();
      }, 10);
    });

    it('should call openFocusForm for FPE with selectedPatient', (done) => {
      const event = { OID: 123 };
      component.selectedPatient = { OID: 456 } as any;
      coreService.requestUserFormGet.and.returnValue(of({ Type: 'Patient' }));
      spyOn<any>(component, 'getFunctionCodeFromFocusType').and.returnValue(MidasFunctions.FPE);
      spyOn(component, 'openFocusForm');

      component.goNext(event);

      setTimeout(() => {
        expect(component.openFocusForm).toHaveBeenCalled();
        done();
      }, 10);
    });
  });

  describe('getFunctionCode', () => {
    beforeEach(() => {
      createComponent();
    });

    it('should return FPRI for Process with ANGFI', () => {
      const result = component.getFunctionCode(FocusDefnType.Process, 'ANGFI');

      expect(result).toBe('FPRI');
    });

    it('should return FCI for Encounter with ANGFI', () => {
      const result = component.getFunctionCode(FocusDefnType.Encounter, 'ANGFI');

      expect(result).toBe('FCI');
    });

    it('should return FEE for Encounter with ANGFE', () => {
      const result = component.getFunctionCode(FocusDefnType.Encounter, 'ANGFE');

      expect(result).toBe('FEE');
    });

    it('should return FPE for Patient with ANGFE', () => {
      const result = component.getFunctionCode(FocusDefnType.Patient, 'ANGFE');

      expect(result).toBe('FPE');
    });

    it('should return FPRE for Process with ANGFE', () => {
      const result = component.getFunctionCode(FocusDefnType.Process, 'ANGFE');

      expect(result).toBe('FPRE');
    });
  });

  describe('getFunctionCodeFromFocusType', () => {
    beforeEach(() => {
      createComponent();
    });

    it('should return FEE for Encounter when user has FEE access', () => {
      authService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);

      const result = component.getFunctionCodeFromFocusType(FocusDefnType.Encounter);

      expect(result).toBe(MidasFunctions.FEE);
    });

    it('should return FCI for Encounter when user has only FCI access', () => {
      authService.hasFunctionOrWorklistFunctionSecurity.and.callFake((func) => func === 'FCI');

      const result = component.getFunctionCodeFromFocusType(FocusDefnType.Encounter);

      expect(result).toBe(MidasFunctions.FCI);
    });

    it('should return FPE for Patient when user has FPE access', () => {
      authService.hasFunctionOrWorklistFunctionSecurity.and.callFake((func) => func === 'FPE');

      const result = component.getFunctionCodeFromFocusType(FocusDefnType.Patient);

      expect(result).toBe(MidasFunctions.FPE);
    });

    it('should return FCI for Patient when user has only FCI access', () => {
      authService.hasFunctionOrWorklistFunctionSecurity.and.callFake((func) => func === 'FCI');

      const result = component.getFunctionCodeFromFocusType(FocusDefnType.Patient);

      expect(result).toBe(MidasFunctions.FCI);
    });

    it('should return FPRE for Process when user has FPRE access', () => {
      authService.hasFunctionOrWorklistFunctionSecurity.and.callFake((func) => func === 'FPRE');

      const result = component.getFunctionCodeFromFocusType(FocusDefnType.Process);

      expect(result).toBe(MidasFunctions.FPRE);
    });

    it('should return FPRI for Process when user has only FPRI access', () => {
      authService.hasFunctionOrWorklistFunctionSecurity.and.callFake((func) => func === 'FPRI');

      const result = component.getFunctionCodeFromFocusType(FocusDefnType.Process);

      expect(result).toBe(MidasFunctions.FPRI);
    });
  });

  describe('openFocusForm', () => {
    beforeEach(() => {
      createComponent();
      component.nv = { navigate: jasmine.createSpy() } as any;
      component.messageRef = jasmine.createSpyObj('BsModalRef', ['hide']);
      component.modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
      component.episodeSelectRef = jasmine.createSpyObj('BsModalRef', ['hide'], {
        content: { formResult: {}, episodeOID: 100 },
      });
    });

    it('should call getEpisodes with correct parameters', () => {
      const focusParams = {
        functioncode: MidasFunctions.FEE,
        focusDefn: { OID: 123, Name: 'Test' },
        focusType: 'Encounter' as any,
      };
      const selectedPatient = { OID: 456 } as any;
      const selectedEncounter = { OID: 789 } as any;

      coreService.getEpisodes.and.returnValue(of({ Episodes: [] }));

      component.openFocusForm(focusParams, selectedPatient, selectedEncounter);

      expect(coreService.getEpisodes).toHaveBeenCalledWith(
        MidasFunctions.FEE,
        789,
        456,
        1,
        123,
        false,
        jasmine.objectContaining({
          Level: 'Encounter',
          InquiryMode: false,
        })
      );
    });

    it('should set InquiryMode to true for FCI', () => {
      const focusParams = {
        functioncode: MidasFunctions.FCI,
        focusDefn: { OID: 123 },
        focusType: 'Patient' as any,
      };

      coreService.getEpisodes.and.returnValue(of({ Episodes: [] }));

      component.openFocusForm(focusParams, { OID: 456 } as any);

      expect(coreService.getEpisodes).toHaveBeenCalledWith(
        MidasFunctions.FCI,
        0,
        456,
        1,
        123,
        false,
        jasmine.objectContaining({
          InquiryMode: true,
        })
      );
    });

    it('should show SelectfocusComponent when episodes are available', (done) => {
      const focusParams = {
        functioncode: MidasFunctions.FEE,
        focusDefn: { OID: 123, Name: 'Test' },
        focusType: 'Encounter' as any,
      };

      coreService.getEpisodes.and.returnValue(
        of({
          Episodes: [{ OID: 1 }, { OID: 2 }],
        })
      );

      component.openFocusForm(focusParams, { OID: 456 } as any);

      setTimeout(() => {
        expect(modalService.show).toHaveBeenCalled();
        done();
      }, 1100);
    });

    it('should navigate when modal is closed with formResult', (done) => {
      const focusParams = {
        functioncode: MidasFunctions.FEE,
        focusDefn: { OID: 123, Name: 'Test' },
        focusType: 'Encounter' as any,
      };

      component.nv = { navigate: jasmine.createSpy() } as any;
      component.messageRef = jasmine.createSpyObj('BsModalRef', ['hide']);
      component.modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
      spyOn(component, 'close');

      // Create a mock modal ref with content
      const mockModalRef = {
        content: {
          formResult: { test: 'data' },
          episodeOID: 999,
        },
        hide: jasmine.createSpy(),
      };

      coreService.getEpisodes.and.returnValue(
        of({
          Episodes: [{ OID: 1 }, { OID: 2 }],
        })
      );

      // Mock modalService.show to return our mock ref
      modalService.show.and.returnValue(mockModalRef as any);

      component.openFocusForm(focusParams, { OID: 456 } as any, { OID: 789 } as any);

      setTimeout(() => {
        // Trigger the onHidden event to simulate modal closing
        const onHiddenSubject = modalService.onHidden as unknown as Subject<any>;
        onHiddenSubject.next(undefined);

        setTimeout(() => {
          expect(component.nv.navigate).toHaveBeenCalledWith(
            MidasFunctions.FEE,
            456,
            789,
            999,
            '',
            component.messageRef,
            component.modalRef,
            { test: 'data' },
            123
          );
          expect(component.close).toHaveBeenCalled();
          done();
        }, 10);
      }, 1100);
    });

    it('should not navigate when modal is closed without formResult', (done) => {
      const focusParams = {
        functioncode: MidasFunctions.FEE,
        focusDefn: { OID: 123, Name: 'Test' },
        focusType: 'Encounter' as any,
      };

      component.nv = { navigate: jasmine.createSpy() } as any;
      spyOn(component, 'close');

      // Create a mock modal ref without formResult
      const mockModalRef = {
        content: {
          formResult: null,
          episodeOID: 999,
        },
        hide: jasmine.createSpy(),
      };

      coreService.getEpisodes.and.returnValue(
        of({
          Episodes: [{ OID: 1 }, { OID: 2 }],
        })
      );

      modalService.show.and.returnValue(mockModalRef as any);

      component.openFocusForm(focusParams, { OID: 456 } as any);

      setTimeout(() => {
        // Trigger the onHidden event to simulate modal closing
        const onHiddenSubject = modalService.onHidden as unknown as Subject<any>;
        onHiddenSubject.next(undefined);

        setTimeout(() => {
          expect(component.nv.navigate).not.toHaveBeenCalled();
          expect(component.close).not.toHaveBeenCalled();
          done();
        }, 10);
      }, 1100);
    });

    it('should call goToForm when no episodes available and not FCI', (done) => {
      const focusParams = {
        functioncode: MidasFunctions.FEE,
        focusDefn: { OID: 123 },
        focusType: 'Encounter' as any,
      };

      coreService.getEpisodes.and.returnValue(of({}));
      spyOn(component, 'goToForm');

      component.openFocusForm(focusParams, { OID: 456 } as any, { OID: 789 } as any);

      setTimeout(() => {
        expect(component.goToForm).toHaveBeenCalledWith(
          MidasFunctions.FEE,
          jasmine.objectContaining({
            PatientOID: 456,
            EncounterOID: 789,
            FormOID: 123,
            EpisodeOID: 0,
          })
        );
        done();
      }, 10);
    });

    it('should show warning toast for FCI with no episodes', (done) => {
      const focusParams = {
        functioncode: MidasFunctions.FCI,
        focusDefn: { OID: 123, Name: 'TestFocus' },
        focusType: 'Patient' as any,
      };

      coreService.getEpisodes.and.returnValue(of({}));

      component.openFocusForm(focusParams, { OID: 456 } as any);

      setTimeout(() => {
        expect(toastService.genericToast).toHaveBeenCalledWith(
          'No Items to Display',
          jasmine.stringContaining('TestFocus'),
          'warning'
        );
        done();
      }, 10);
    });

    it('should show warning toast on error', (done) => {
      const focusParams = {
        functioncode: MidasFunctions.FEE,
        focusDefn: { OID: 123 },
        focusType: 'Encounter' as any,
      };

      coreService.getEpisodes.and.returnValue(throwError(() => new Error('Test error')));

      component.openFocusForm(focusParams, { OID: 456 } as any);

      setTimeout(() => {
        expect(toastService.genericToast).toHaveBeenCalledWith(
          'Unable to get episode information.',
          '',
          'warning'
        );
        done();
      }, 10);
    });
  });

  describe('goToForm', () => {
    beforeEach(() => {
      createComponent();
      component.nv = { navigate: jasmine.createSpy() } as any;
      component.messageRef = jasmine.createSpyObj('BsModalRef', ['hide']);
      component.modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
      component.cmFunction = { LookupOptions: { ReadOnly: false } } as any;
    });

    it('should call requestUserFormInit with merged params', () => {
      const initParams = {
        PatientOID: 456,
        EncounterOID: 789,
        FormOID: 123,
        EpisodeOID: 0,
      };

      coreService.requestUserFormInit.and.returnValue(
        of({
          PatientOID: 456,
          EncounterOID: 789,
          EpisodeOID: 100,
        })
      );

      component.goToForm(MidasFunctions.FEE, initParams);

      expect(coreService.requestUserFormInit).toHaveBeenCalledWith(
        jasmine.objectContaining({
          PatientOID: 456,
          EncounterOID: 789,
          FormOID: 123,
          EpisodeOID: 0,
          ProviderOID: 0,
          OrganizationOID: 0,
          WorkID: 0,
          InquiryMode: false,
        })
      );
    });

    it('should call nv.navigate with correct parameters', (done) => {
      const initParams = {
        PatientOID: 456,
        EncounterOID: 789,
        FormOID: 123,
        EpisodeOID: 0,
      };

      coreService.requestUserFormInit.and.returnValue(
        of({
          PatientOID: 456,
          EncounterOID: 789,
          EpisodeOID: 100,
        })
      );

      component.goToForm(MidasFunctions.FEE, initParams);

      setTimeout(() => {
        expect(component.nv.navigate).toHaveBeenCalledWith(
          MidasFunctions.FEE,
          456,
          789,
          100,
          '',
          component.messageRef,
          component.modalRef,
          jasmine.any(Object),
          123
        );
        done();
      }, 10);
    });

    it('should set goingToForm to false', (done) => {
      component.goingToForm = true;
      coreService.requestUserFormInit.and.returnValue(
        of({
          PatientOID: 456,
          EncounterOID: 789,
          EpisodeOID: 100,
        })
      );

      component.goToForm(MidasFunctions.FEE, {
        PatientOID: 456,
        EncounterOID: 789,
        FormOID: 123,
        EpisodeOID: 0,
      });

      setTimeout(() => {
        expect(component.goingToForm).toBe(false);
        done();
      }, 10);
    });

    it('should hide modalRef', (done) => {
      coreService.requestUserFormInit.and.returnValue(
        of({
          PatientOID: 456,
          EncounterOID: 789,
          EpisodeOID: 100,
        })
      );

      component.goToForm(MidasFunctions.FEE, {
        PatientOID: 456,
        EncounterOID: 789,
        FormOID: 123,
        EpisodeOID: 0,
      });

      setTimeout(() => {
        expect(component.modalRef.hide).toHaveBeenCalled();
        done();
      }, 10);
    });
  });

  describe('close', () => {
    beforeEach(() => {
      createComponent();
      component.modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    });

    it('should hide modalRef', () => {
      component.close();

      expect(component.modalRef.hide).toHaveBeenCalled();
    });
  });
});
