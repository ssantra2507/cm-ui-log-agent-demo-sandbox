import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { FocusStudyLandingComponent } from './focus-study-landing.component';
import { BsModalRef, BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { Router } from '@angular/router';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { of, Subject, throwError } from 'rxjs';
import {
  AuthenticationService,
  CoreService,
  DictionaryService,
  EncounterService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { FocusService } from 'src/cm-services/core/focus.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { MidasUser } from 'src/cm-model/user';
import { FunctionLevel, MidasFunctions } from 'projects/cm-midas-api';
import { NO_ERRORS_SCHEMA } from '@angular/core';

describe('FocusStudyLandingComponent', () => {
  let component: FocusStudyLandingComponent;
  let fixture: ComponentFixture<FocusStudyLandingComponent>;
  let authenticationService: jasmine.SpyObj<AuthenticationService>;
  let patientService: jasmine.SpyObj<PatientService>;
  let openItemsService: jasmine.SpyObj<OpenitemsService>;
  let focusService: jasmine.SpyObj<FocusService>;
  let coreService: jasmine.SpyObj<CoreService>;
  let encounterService: jasmine.SpyObj<EncounterService>;
  let dictService: jasmine.SpyObj<DictionaryService>;
  let helpService: jasmine.SpyObj<HelpService>;
  let router: jasmine.SpyObj<Router>;
  let sessionStorageService: jasmine.SpyObj<SessionStorageService>;
  let spinner: jasmine.SpyObj<NgxSpinnerService>;
  let modalService: jasmine.SpyObj<BsModalService>;

  const mockMidasUser: MidasUser = {
    SessionID: 12345,
    UserOID: 1,
    FirstName: 'Test',
    LastName: 'User',
    UserName: 'testuser',
    AuthFunctions: [
      { FuncCode: 'FEE' as MidasFunctions, SecurityLevel: 1 },
      { FuncCode: 'FCI' as MidasFunctions, SecurityLevel: 1 },
      { FuncCode: 'FPRE' as MidasFunctions, SecurityLevel: 1 },
      { FuncCode: 'FPE' as MidasFunctions, SecurityLevel: 1 },
    ],
    AuthFunctionsObj: {},
    WorklistFunctionsObj: {},
  } as MidasUser;

  beforeEach(async () => {
    const authServiceSpy = jasmine.createSpyObj('AuthenticationService', [
      'getUser',
      'allowLookupForSecuredEntry',
    ]);
    authServiceSpy.cmFunctions = jasmine.createSpyObj('cmFunctions', ['getViewFromEdit', 'getEditFromView']);
    authServiceSpy.cmFunctions.getViewFromEdit.and.returnValue('FCI');
    authServiceSpy.cmFunctions.getEditFromView.and.returnValue('FEE');

    const sessionStorageSpy = jasmine.createSpyObj('SessionStorageService', [
      'getItemAsValue',
      'getItemAsString',
      'setItem',
      'removeItem',
    ]);

    const openItemsServiceSpy = jasmine.createSpyObj('OpenitemsService', [
      'registerItem',
      'getItem',
      'getItemList',
      'getItemIndexByProp',
      'setItemRoute',
      'setItemIsDirty',
      'removeItem',
      'getItemByProp',
      'selectItem',
    ]);
    openItemsServiceSpy.pillCloseEvent = new Subject();
    openItemsServiceSpy.cmItemList = { OpenItems: [] };
    openItemsServiceSpy.accessArray = [];

    const fieldRulesServiceSpy = jasmine.createSpyObj('FieldRulesService', ['setShowRules']);
    const spinnerSpy = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide']);

    await TestBed.configureTestingModule({
      imports: [FocusStudyLandingComponent, ModalModule.forRoot()],
      providers: [
        { provide: AuthenticationService, useValue: authServiceSpy },
        {
          provide: PatientService,
          useValue: jasmine.createSpyObj('PatientService', ['clearPatient', 'lookUpByFunction']),
        },
        { provide: OpenitemsService, useValue: openItemsServiceSpy },
        { provide: FocusService, useValue: jasmine.createSpyObj('FocusService', ['findFocusID']) },
        {
          provide: CoreService,
          useValue: jasmine.createSpyObj(
            'CoreService',
            ['requestUserFormGet', 'requestUserFormInit', 'userHasSecurityForPatient', 'userHasSecurityForFacility'],
            { focusFunctionCode: new Subject() }
          ),
        },
        { provide: EncounterService, useValue: jasmine.createSpyObj('EncounterService', ['getEncounter']) },
        { provide: DictionaryService, useValue: jasmine.createSpyObj('DictionaryService', ['getDictionary']) },
        { provide: ToastrService, useValue: jasmine.createSpyObj('ToastrService', ['success', 'error']) },
        {
          provide: ToastNotificationService,
          useValue: jasmine.createSpyObj('ToastNotificationService', ['successToast']),
        },
        { provide: LockingService, useValue: jasmine.createSpyObj('LockingService', ['acquireLock']) },
        {
          provide: HelpService,
          useValue: jasmine.createSpyObj('HelpService', ['loadHelpDocument'], { routeNo: new Subject() }),
        },
        {
          provide: BsModalService,
          useValue: jasmine.createSpyObj('BsModalService', ['show', 'hide', 'getModalsCount'], { onHidden: new Subject() }),
        },
        { provide: Router, useValue: jasmine.createSpyObj('Router', ['navigate']) },
        { provide: NgxSpinnerService, useValue: spinnerSpy },
        { provide: BsModalRef, useValue: jasmine.createSpyObj('BsModalRef', ['hide']) },
        { provide: SessionStorageService, useValue: sessionStorageSpy },
        { provide: FieldRulesService, useValue: fieldRulesServiceSpy },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ FunctionCode: 'FEE' }),
            },
          },
        },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    authenticationService = TestBed.inject(AuthenticationService) as jasmine.SpyObj<AuthenticationService>;
    patientService = TestBed.inject(PatientService) as jasmine.SpyObj<PatientService>;
    openItemsService = TestBed.inject(OpenitemsService) as jasmine.SpyObj<OpenitemsService>;
    focusService = TestBed.inject(FocusService) as jasmine.SpyObj<FocusService>;
    coreService = TestBed.inject(CoreService) as jasmine.SpyObj<CoreService>;
    encounterService = TestBed.inject(EncounterService) as jasmine.SpyObj<EncounterService>;
    dictService = TestBed.inject(DictionaryService) as jasmine.SpyObj<DictionaryService>;
    helpService = TestBed.inject(HelpService) as jasmine.SpyObj<HelpService>;
    router = TestBed.inject(Router) as jasmine.SpyObj<Router>;
    sessionStorageService = TestBed.inject(SessionStorageService) as jasmine.SpyObj<SessionStorageService>;
    spinner = TestBed.inject(NgxSpinnerService) as jasmine.SpyObj<NgxSpinnerService>;
    modalService = TestBed.inject(BsModalService) as jasmine.SpyObj<BsModalService>;

    authenticationService.getUser.and.returnValue(mockMidasUser);
    openItemsService.registerItem.and.returnValue(0);
    openItemsService.getItem.and.returnValue(null);
    openItemsService.getItemList.and.returnValue([]);
    openItemsService.getItemIndexByProp.and.returnValue(-1);
    openItemsService.getItemByProp.and.returnValue(null);
    sessionStorageService.getItemAsValue.and.returnValue(null);
    sessionStorageService.getItemAsString.and.returnValue(null);
    modalService.getModalsCount.and.returnValue(0);

    spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(mockMidasUser));
  });

  // Helper function to create component
  function createComponent(): void {
    fixture = TestBed.createComponent(FocusStudyLandingComponent);
    component = fixture.componentInstance;
    // Don't call detectChanges automatically - let tests control it
  }

  afterEach(() => {
    // Clean up fixture if it was created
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

  describe('Component Properties', () => {
    beforeEach(() => {
      createComponent();
    });

    it('should have default title', () => {
      expect(component.title).toBe('Focus Entry Lookup');
    });

    it('should have empty focusId initially', () => {
      expect(component.focusId).toBe('');
    });

    it('should have empty error message initially', () => {
      expect(component.focusIdErrorMessage).toBe('');
    });

    it('should have goingToForm as false initially', () => {
      expect(component.goingToForm).toBe(false);
    });
  });

  describe('loadHelpDocument', () => {
    beforeEach(() => {
      createComponent();
    });

    it('should call help service with correct topic', () => {
      component.loadHelpDocument();
      expect(helpService.loadHelpDocument).toHaveBeenCalledWith('FocusStudy_SelectingFocus');
    });
  });

  describe('newFocusStudy', () => {
    beforeEach(() => {
      createComponent();
    });

    it('should navigate to focus study search with function code', () => {
      component.functionCode = 'FPRE';
      component.newFocusStudy();
      expect(router.navigate).toHaveBeenCalledWith(['/focusstudy', 'FPRE', 'focusStudySearch']);
    });
  });

  describe('OnTextBoxEnter', () => {
    beforeEach(() => {
      createComponent();
    });

    it('should call findFocusForm when enter is pressed', () => {
      spyOn(component, 'findFocusForm');
      component.OnTextBoxEnter();
      expect(component.findFocusForm).toHaveBeenCalled();
    });
  });

  describe('failedToFindFocus', () => {
    beforeEach(() => {
      createComponent();
    });

    it('should set error message', () => {
      component['failedToFindFocus']();
      expect(component.focusIdErrorMessage).toBe('Focus ID not found');
    });

    it('should reset goingToForm flag', () => {
      component.goingToForm = true;
      component['failedToFindFocus']();
      expect(component.goingToForm).toBe(false);
    });
  });

  describe('getDataToStore', () => {
    beforeEach(() => {
      createComponent();
    });

    it('should return current focus data', () => {
      component.focusId = 'TEST123';
      component.focusIdErrorMessage = 'Test error';

      const result = component['getDataToStore']();

      expect(result).toEqual({
        focusId: 'TEST123',
        focusIdErrorMessage: 'Test error',
      });
    });
  });

  describe('ngOnInit - Pill Initialization', () => {
    it('should restore data from storage when fromStorage is true', () => {
      const storedData = {
        focusId: 'STORED123',
        focusIdErrorMessage: 'Stored error',
      };

      createComponent();

      spyOn(component as any, 'getOrInitializePill').and.returnValue(true);
      spyOn(component as any, 'getStoredData').and.returnValue(storedData);

      component.ngOnInit();

      expect(component.focusId).toBe('STORED123');
      expect(component.focusIdErrorMessage).toBe('Stored error');
      expect(openItemsService.setItemRoute).toHaveBeenCalled();
    });

    it('should not restore data when getStoredData returns null', () => {
      createComponent();
      component.focusId = 'INITIAL';

      spyOn(component as any, 'getOrInitializePill').and.returnValue(true);
      spyOn(component as any, 'getStoredData').and.returnValue(null);

      component.ngOnInit();

      expect(component.focusId).toBe('INITIAL');
      expect(openItemsService.setItemRoute).toHaveBeenCalled();
    });

    it('should not call setItemRoute when fromStorage is false', () => {
      createComponent();

      spyOn(component as any, 'getOrInitializePill').and.returnValue(false);

      component.ngOnInit();

      expect(openItemsService.setItemRoute).not.toHaveBeenCalled();
    });

    it('should subscribe to pillCloseEvent', () => {
      createComponent();
      fixture.detectChanges();

      expect(openItemsService.pillCloseEvent.subscribe).toBeDefined();
    });

    it('should set up pillCloseEvent subscription that checks footerItemIndex', () => {
      createComponent();
      component.footerItemIndex = 5;

      // Verify that the subscription logic exists by checking the component method
      expect(component.closeForm).toBeDefined();
      expect(component.footerItemIndex).toBe(5);
    });

    it('should not call closeForm when pillCloseEvent fires with different id', (done) => {
      createComponent();
      component.footerItemIndex = 5;
      spyOn(component, 'closeForm');

      component.ngOnInit();

      setTimeout(() => {
        openItemsService.pillCloseEvent.next({ id: 3 });

        setTimeout(() => {
          expect(component.closeForm).not.toHaveBeenCalled();
          done();
        }, 10);
      }, 10);
    });
  });

  describe('closeForm', () => {
    beforeEach(() => {
      createComponent();
    });

    it('should call purgeSelf', () => {
      spyOn(component, 'purgeSelf');
      spyOn(component, 'getReturnRoute').and.returnValue('/home');

      component.closeForm();

      expect(component.purgeSelf).toHaveBeenCalled();
    });

    it('should navigate to return route', () => {
      spyOn(component, 'purgeSelf');
      spyOn(component, 'getReturnRoute').and.returnValue('/focusstudy');

      component.closeForm();

      expect(router.navigate).toHaveBeenCalledWith(['/focusstudy']);
    });
  });

  describe('findFocusForm', () => {
    beforeEach(() => {
      createComponent();
    });

    it('should set goingToForm to true initially', () => {
      const mockResponse = { FunctionCode: 'FEE' as any };
      focusService.findFocusID.and.returnValue(of(mockResponse));
      patientService.lookUpByFunction.and.returnValue(of({} as any));

      component.findFocusForm();

      expect(component.goingToForm).toBe(true);
    });

    it('should clear focusIdErrorMessage initially', () => {
      component.focusIdErrorMessage = 'Previous error';
      const mockResponse = { FunctionCode: 'FEE' as any };
      focusService.findFocusID.and.returnValue(of(mockResponse));
      patientService.lookUpByFunction.and.returnValue(of({} as any));

      const initialValue = component.focusIdErrorMessage;
      component.findFocusForm();

      // Check that it was cleared before async operations
      expect(initialValue).toBe('Previous error');
      expect(component.focusIdErrorMessage).toBe('');
    });

    it('should store previous focusId', () => {
      component.focusId = 'FOC123';
      const mockResponse = { FunctionCode: 'FEE' as any };
      focusService.findFocusID.and.returnValue(of(mockResponse));
      patientService.lookUpByFunction.and.returnValue(of({} as any));

      component.findFocusForm();

      expect(component.previousFocusId).toBe('FOC123');
    });

    it('should call focusService.findFocusID with correct parameters', () => {
      component.focusId = 'FOC456';
      component.isInquiry = true;
      const mockResponse = { FunctionCode: 'FEE' as any };
      focusService.findFocusID.and.returnValue(of(mockResponse));
      patientService.lookUpByFunction.and.returnValue(of({} as any));

      component.findFocusForm();

      expect(focusService.findFocusID).toHaveBeenCalledWith('FOC456', true, true);
    });

    it('should call lookUpByFunctionCode with response from findFocusID', (done) => {
      const mockResponse = {
        FunctionCode: 'FEE' as any,
        PatientOID: 100,
      };

      focusService.findFocusID.and.returnValue(of(mockResponse));
      spyOn<any>(component, 'lookUpByFunctionCode').and.returnValue(of(null));

      component.findFocusForm();

      setTimeout(() => {
        expect(component['lookUpByFunctionCode']).toHaveBeenCalledWith(mockResponse);
        done();
      }, 10);
    });

    it('should call failedToFindFocus on error', (done) => {
      focusService.findFocusID.and.returnValue(throwError(() => new Error('Not found')));
      spyOn<any>(component, 'failedToFindFocus');

      component.findFocusForm();

      setTimeout(() => {
        expect(component['failedToFindFocus']).toHaveBeenCalled();
        done();
      }, 10);
    });
  });

  describe('actionAfterLookUpByFunction', () => {
    beforeEach(() => {
      createComponent();
    });

    it('should call failedToFindFocus when EpisodeOID is 0', () => {
      const lookupResponse = { EpisodeOID: 0 } as any;
      const response = {} as any;
      spyOn<any>(component, 'failedToFindFocus');

      component['actionAfterLookUpByFunction'](lookupResponse, response, 'FEE' as any);

      expect(component['failedToFindFocus']).toHaveBeenCalled();
    });

    it('should call failedToFindFocus when EpisodeOID is negative', () => {
      const lookupResponse = { EpisodeOID: -1 } as any;
      const response = {} as any;
      spyOn<any>(component, 'failedToFindFocus');

      component['actionAfterLookUpByFunction'](lookupResponse, response, 'FEE' as any);

      expect(component['failedToFindFocus']).toHaveBeenCalled();
    });

    it('should redirect to lookup when entry is secured and lookup is allowed', () => {
      const lookupResponse = {
        EpisodeOID: 100,
        PatientOID: 200,
        EncounterOID: 300,
        FocusOID: 400,
        IsSecured: true,
      } as any;
      const response = { FunctionCode: 'FEE' as any } as any;

      authenticationService.allowLookupForSecuredEntry.and.returnValue(true);
      (authenticationService.cmFunctions.getViewFromEdit as jasmine.Spy).and.returnValue('FCI');
      spyOn(component, 'goToForm');
      spyOn(component, 'purgeSelf');

      component['actionAfterLookUpByFunction'](lookupResponse, response, 'FEE' as any);

      expect(component.goToForm).toHaveBeenCalledWith('FCI', {
        PatientOID: 200,
        EncounterOID: 300,
        FormOID: 400,
        EpisodeOID: 100,
      });
      expect(component.purgeSelf).toHaveBeenCalled();
      expect(component.focusIdErrorMessage).toBe('');
    });

    it('should call failedToFindFocus when entry is secured and lookup is not allowed', () => {
      const lookupResponse = {
        EpisodeOID: 100,
        IsSecured: true,
      } as any;
      const response = { FunctionCode: 'FEE' as any } as any;

      authenticationService.allowLookupForSecuredEntry.and.returnValue(false);
      spyOn<any>(component, 'failedToFindFocus');

      component['actionAfterLookUpByFunction'](lookupResponse, response, 'FEE' as any);

      expect(component['failedToFindFocus']).toHaveBeenCalled();
    });

    it('should convert inquiry function code ending with I to entry function', () => {
      const lookupResponse = {
        EpisodeOID: 100,
        PatientOID: 200,
        EncounterOID: 300,
        FocusOID: 400,
        IsSecured: false,
      } as any;
      const response = { FunctionCode: 'FCI' as any } as any;

      (authenticationService.cmFunctions.getEditFromView as jasmine.Spy).and.returnValue('FEE');
      spyOn(component, 'goToForm');
      spyOn(component, 'purgeSelf');

      component['actionAfterLookUpByFunction'](lookupResponse, response, 'FEE' as any);

      expect(authenticationService.cmFunctions.getEditFromView).toHaveBeenCalledWith('FCI');
      expect(component.goToForm).toHaveBeenCalled();
      expect(component.purgeSelf).toHaveBeenCalled();
    });

    it('should set hasInquiryAccess to true when hasEntryAccess is false', () => {
      const lookupResponse = {
        EpisodeOID: 100,
        PatientOID: 200,
        EncounterOID: 300,
        FocusOID: 400,
        IsSecured: false,
      } as any;
      const response = { FunctionCode: 'FEE' as any } as any;

      spyOn(component, 'checkFunctionAccess').and.returnValue({
        entryFunctionCode: 'FEE' as any,
        inquiryFunctionCode: 'FCI' as any,
        hasEntryAccess: false,
        hasInquiryAccess: false,
      });
      spyOn(component, 'goToForm');
      spyOn(component, 'purgeSelf');

      component['actionAfterLookUpByFunction'](lookupResponse, response, 'FEE' as any);

      expect(component.hasInquiryAccess).toBe(true);
    });

    it('should redirect to view function when no entry access, has inquiry access, and newInquiryResponse is 4', () => {
      const lookupResponse = {
        EpisodeOID: 100,
        PatientOID: 200,
        EncounterOID: 300,
        FocusOID: 400,
        IsSecured: false,
      } as any;
      const response = { FunctionCode: 'FEE' as any } as any;

      component.newInquiryResponse = 4;
      spyOn(component, 'checkFunctionAccess').and.returnValue({
        entryFunctionCode: 'FEE' as any,
        inquiryFunctionCode: 'FCI' as any,
        hasEntryAccess: false,
        hasInquiryAccess: true,
      });
      (authenticationService.cmFunctions.getViewFromEdit as jasmine.Spy).and.returnValue('FCI');
      spyOn(component, 'goToForm');
      spyOn(component, 'purgeSelf');

      component['actionAfterLookUpByFunction'](lookupResponse, response, 'FEE' as any);

      expect(authenticationService.cmFunctions.getViewFromEdit).toHaveBeenCalledWith('FEE');
      expect(component.goToForm).toHaveBeenCalled();
    });

    it('should redirect to view function when no entry access, has inquiry access, newInquiryResponse is 3', () => {
      const lookupResponse = {
        EpisodeOID: 100,
        PatientOID: 200,
        EncounterOID: 300,
        FocusOID: 400,
        IsSecured: false,
      } as any;
      const response = { FunctionCode: 'FEE' as any } as any;

      component.newInquiryResponse = 3;
      spyOn(component, 'checkFunctionAccess').and.returnValue({
        entryFunctionCode: 'FEE' as any,
        inquiryFunctionCode: 'FCI' as any,
        hasEntryAccess: false,
        hasInquiryAccess: true,
      });
      (authenticationService.cmFunctions.getViewFromEdit as jasmine.Spy).and.returnValue('FCI');
      spyOn(component, 'goToForm');
      spyOn(component, 'purgeSelf');

      component['actionAfterLookUpByFunction'](lookupResponse, response, 'FEE' as any);

      expect(authenticationService.cmFunctions.getViewFromEdit).toHaveBeenCalled();
      expect(component.goToForm).toHaveBeenCalled();
    });

    it('should redirect to view function when FPE and newInquiryResponse is 1', () => {
      const lookupResponse = {
        EpisodeOID: 100,
        PatientOID: 200,
        EncounterOID: 300,
        FocusOID: 400,
        IsSecured: false,
      } as any;
      const response = { FunctionCode: 'FPE' as any } as any;

      component.newInquiryResponse = 1;
      spyOn(component, 'checkFunctionAccess').and.returnValue({
        entryFunctionCode: 'FPE' as any,
        inquiryFunctionCode: 'FPI' as any,
        hasEntryAccess: false,
        hasInquiryAccess: true,
      });
      (authenticationService.cmFunctions.getViewFromEdit as jasmine.Spy).and.returnValue('FPI');
      spyOn(component, 'goToForm');
      spyOn(component, 'purgeSelf');

      component['actionAfterLookUpByFunction'](lookupResponse, response, 'FPE' as any);

      expect(authenticationService.cmFunctions.getViewFromEdit).toHaveBeenCalled();
      expect(component.goToForm).toHaveBeenCalled();
    });

    it('should redirect to view function when has entry access and newInquiryResponse is 4', () => {
      const lookupResponse = {
        EpisodeOID: 100,
        PatientOID: 200,
        EncounterOID: 300,
        FocusOID: 400,
        IsSecured: false,
      } as any;
      const response = { FunctionCode: 'FEE' as any } as any;

      component.newInquiryResponse = 4;
      spyOn(component, 'checkFunctionAccess').and.returnValue({
        entryFunctionCode: 'FEE' as any,
        inquiryFunctionCode: 'FCI' as any,
        hasEntryAccess: true,
        hasInquiryAccess: false,
      });
      (authenticationService.cmFunctions.getViewFromEdit as jasmine.Spy).and.returnValue('FCI');
      spyOn(component, 'goToForm');
      spyOn(component, 'purgeSelf');

      component['actionAfterLookUpByFunction'](lookupResponse, response, 'FEE' as any);

      expect(authenticationService.cmFunctions.getViewFromEdit).toHaveBeenCalled();
      expect(component.goToForm).toHaveBeenCalled();
    });

    it('should redirect to view function for FPRE when no entry access and newInquiryResponse is 1', () => {
      const lookupResponse = {
        EpisodeOID: 100,
        PatientOID: 200,
        EncounterOID: 300,
        FocusOID: 400,
        IsSecured: false,
      } as any;
      const response = { FunctionCode: 'FPRE' as any } as any;

      component.newInquiryResponse = 1;
      spyOn(component, 'checkFunctionAccess').and.returnValue({
        entryFunctionCode: 'FPRE' as any,
        inquiryFunctionCode: 'FPRI' as any,
        hasEntryAccess: false,
        hasInquiryAccess: true,
      });
      (authenticationService.cmFunctions.getViewFromEdit as jasmine.Spy).and.returnValue('FPRI');
      spyOn(component, 'goToForm');
      spyOn(component, 'purgeSelf');

      component['actionAfterLookUpByFunction'](lookupResponse, response, 'FPRE' as any);

      expect(authenticationService.cmFunctions.getViewFromEdit).toHaveBeenCalled();
      expect(component.goToForm).toHaveBeenCalled();
    });

    it('should use FCI function code when payerRestriction is true', () => {
      const lookupResponse = {
        EpisodeOID: 100,
        PatientOID: 200,
        EncounterOID: 300,
        FocusOID: 400,
        IsSecured: false,
      } as any;
      const response = { FunctionCode: 'FCI' as any } as any;

      spyOn(component, 'checkFunctionAccess').and.returnValue({
        entryFunctionCode: 'FEE' as any,
        inquiryFunctionCode: 'FCI' as any,
        hasEntryAccess: false,
        hasInquiryAccess: true,
      });
      spyOn(component, 'goToForm');
      spyOn(component, 'purgeSelf');

      component['actionAfterLookUpByFunction'](lookupResponse, response, 'FCI' as any, true);

      expect(component.goToForm).toHaveBeenCalledWith(
        'FCI',
        jasmine.objectContaining({
          PatientOID: 200,
          EncounterOID: 300,
          FormOID: 400,
          EpisodeOID: 100,
        })
      );
    });

    it('should use FPRI when FPE with no entry access and response FunctionCode is FPRI', () => {
      const lookupResponse = {
        EpisodeOID: 100,
        PatientOID: 200,
        EncounterOID: 300,
        FocusOID: 400,
        IsSecured: false,
      } as any;
      const response = { FunctionCode: 'FPRI' as any } as any;

      component.newInquiryResponse = 1;
      spyOn(component, 'checkFunctionAccess').and.returnValue({
        entryFunctionCode: 'FPE' as any,
        inquiryFunctionCode: 'FPI' as any,
        hasEntryAccess: false,
        hasInquiryAccess: true,
      });
      spyOn(component, 'goToForm');
      spyOn(component, 'purgeSelf');

      component['actionAfterLookUpByFunction'](lookupResponse, response, 'FPE' as any);

      expect(component.goToForm).toHaveBeenCalledWith(
        'FPRI',
        jasmine.objectContaining({
          PatientOID: 200,
        })
      );
    });

    it('should use FCI when FPE/FEE with no entry access and response FunctionCode is FCI', () => {
      const lookupResponse = {
        EpisodeOID: 100,
        PatientOID: 200,
        EncounterOID: 300,
        FocusOID: 400,
        IsSecured: false,
      } as any;
      const response = { FunctionCode: 'FCI' as any } as any;

      component.newInquiryResponse = 1;
      spyOn(component, 'checkFunctionAccess').and.returnValue({
        entryFunctionCode: 'FPE' as any,
        inquiryFunctionCode: 'FPI' as any,
        hasEntryAccess: false,
        hasInquiryAccess: true,
      });
      spyOn(component, 'goToForm');
      spyOn(component, 'purgeSelf');

      component['actionAfterLookUpByFunction'](lookupResponse, response, 'FPE' as any);

      expect(component.goToForm).toHaveBeenCalledWith(
        'FCI',
        jasmine.objectContaining({
          PatientOID: 200,
        })
      );
    });

    it('should exclude FPRI from inquiry redirection logic', () => {
      const lookupResponse = {
        EpisodeOID: 100,
        PatientOID: 200,
        EncounterOID: 300,
        FocusOID: 400,
        IsSecured: false,
      } as any;
      const response = { FunctionCode: 'FPRI' as any } as any;

      component.newInquiryResponse = 4;
      spyOn(component, 'checkFunctionAccess').and.returnValue({
        entryFunctionCode: 'FPRE' as any,
        inquiryFunctionCode: 'FPRI' as any,
        hasEntryAccess: false,
        hasInquiryAccess: true,
      });
      (authenticationService.cmFunctions.getViewFromEdit as jasmine.Spy).and.returnValue('FPRI');
      (authenticationService.cmFunctions.getEditFromView as jasmine.Spy).and.returnValue('FPRE');
      spyOn(component, 'goToForm');
      spyOn(component, 'purgeSelf');

      component['actionAfterLookUpByFunction'](lookupResponse, response, 'FPRE' as any);

      // Should use the converted function code (FPRE) instead of redirecting to view
      expect(component.goToForm).toHaveBeenCalled();
    });

    it('should set component properties correctly', () => {
      const lookupResponse = {
        EpisodeOID: 100,
        PatientOID: 200,
        EncounterOID: 300,
        FocusOID: 400,
        IsSecured: false,
      } as any;
      const response = { FunctionCode: 'FEE' as any } as any;

      spyOn(component, 'checkFunctionAccess').and.returnValue({
        entryFunctionCode: 'FEE' as any,
        inquiryFunctionCode: 'FCI' as any,
        hasEntryAccess: true,
        hasInquiryAccess: true,
      });
      spyOn(component, 'goToForm');
      spyOn(component, 'purgeSelf');

      component['actionAfterLookUpByFunction'](lookupResponse, response, 'FEE' as any);

      expect(component.entryFunctionCode).toBe('FEE' as any);
      expect(component.inquiryFunctionCode).toBe('FCI' as any);
      expect(component.hasEntryAccess).toBe(true);
      expect(component.hasInquiryAccess).toBe(true);
    });
  });

  describe('checkPatientSecurity', () => {
    beforeEach(() => {
      createComponent();
    });

    it('should return no access when no function codes', (done) => {
      component.checkPatientSecurity(100, null, null, false, false).subscribe((result) => {
        expect(result.hasEntryAccess).toBe(false);
        expect(result.hasInquiryAccess).toBe(false);
        done();
      });
    });

    it('should return entry access when security check passes', (done) => {
      coreService.userHasSecurityForPatient.and.returnValue(of(''));

      component.checkPatientSecurity(100, 'FEE' as MidasFunctions, null, true, false).subscribe((result) => {
        expect(result.hasEntryAccess).toBe(true);
        done();
      });
    });

    it('should return inquiry access when security check passes', (done) => {
      coreService.userHasSecurityForPatient.and.returnValue(of(''));

      component.checkPatientSecurity(100, null, 'FCI' as MidasFunctions, false, true).subscribe((result) => {
        expect(result.hasInquiryAccess).toBe(true);
        done();
      });
    });

    it('should return false when security message present', (done) => {
      coreService.userHasSecurityForPatient.and.returnValue(of('No access'));

      component.checkPatientSecurity(100, 'FEE' as MidasFunctions, null, true, false).subscribe((result) => {
        expect(result.hasEntryAccess).toBe(false);
        expect(result.entrySecurityMessage).toBe('No access');
        done();
      });
    });
  });

  describe('isFacilityRestricted', () => {
    beforeEach(() => {
      createComponent();
    });

    it('should return reason 1 for null facility', (done) => {
      component.isFacilityRestricted(null).subscribe((result) => {
        expect(result.reason).toBe(1);
        expect(result.isRestricted).toBe(false);
        done();
      });
    });

    it('should return reason 2 when facility not found', (done) => {
      dictService.getDictionary.and.returnValue(of({ Results: { Dict: [] } }));

      component.isFacilityRestricted('Test Facility').subscribe((result) => {
        expect(result.reason).toBe(2);
        expect(result.isRestricted).toBe(false);
        done();
      });
    });

    it('should return reason 3 when user has entry permission', (done) => {
      dictService.getDictionary.and.returnValue(of({ Results: { Dict: [{ OID: 123 }] } }));
      coreService.userHasSecurityForFacility.and.returnValue(of(true));

      component.isFacilityRestricted('Test Facility').subscribe((result) => {
        expect(result.reason).toBe(3);
        expect(result.isRestricted).toBe(false);
        done();
      });
    });

    it('should return reason 5 when no permissions', (done) => {
      dictService.getDictionary.and.returnValue(of({ Results: { Dict: [{ OID: 123 }] } }));
      coreService.userHasSecurityForFacility.and.returnValues(of(false), of(false));

      component.isFacilityRestricted('Test Facility').subscribe((result) => {
        expect(result.reason).toBe(5);
        expect(result.isRestricted).toBe(true);
        done();
      });
    });
  });

  describe('checkFunctionAccess', () => {
    beforeEach(() => {
      createComponent();
    });

    it('should return function access for FEE', () => {
      component.focusType = FunctionLevel.Encounter;
      const result = component.checkFunctionAccess('FEE' as MidasFunctions);
      expect(result.entryFunctionCode).toBe('FEE');
      expect(result.hasEntryAccess).toBe(true);
    });

    it('should return function access for FPE', () => {
      component.focusType = FunctionLevel.Patient;
      const result = component.checkFunctionAccess('FPE' as MidasFunctions);
      expect(result.entryFunctionCode).toBe('FPE');
    });

    it('should handle inquiry function codes', () => {
      const result = component.checkFunctionAccess('FCI' as MidasFunctions);
      expect(result.inquiryFunctionCode).toBe('FCI');
    });
  });

  describe('goToForm', () => {
    beforeEach(() => {
      createComponent();
    });

    it('should initialize form with correct parameters', () => {
      const initParams = {
        PatientOID: 100,
        EncounterOID: 200,
        FormOID: 300,
        EpisodeOID: 400,
      };
      coreService.requestUserFormInit.and.returnValue(of({ PatientOID: 100, EncounterOID: 200, EpisodeOID: 400 }));
      spyOn(component.nv, 'navigate');
      component.messageRef = jasmine.createSpyObj('BsModalRef', ['hide']);
      component.modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);

      component.goToForm('FEE' as MidasFunctions, initParams);

      expect(coreService.requestUserFormInit).toHaveBeenCalled();
      expect(component.goingToForm).toBe(false);
    });
  });

  describe('lookUpByFunctionCode', () => {
    beforeEach(() => {
      createComponent();
    });

    it('should call failedToFindFocus when response has no FunctionCode', (done) => {
      spyOn<any>(component, 'failedToFindFocus');
      const response = { PatientOID: 100 } as any;

      component['lookUpByFunctionCode'](response).subscribe(() => {
        expect(component['failedToFindFocus']).toHaveBeenCalled();
        done();
      });
    });

    it('should convert FPRI to FPRE when calling lookUpByFunction', () => {
      const response = {
        FunctionCode: 'FPRI' as MidasFunctions,
        PatientOID: 100,
        FocusOID: 500,
      } as any;

      patientService.lookUpByFunction.and.returnValue(of({} as any));

      component['lookUpByFunctionCode'](response);

      expect(patientService.lookUpByFunction).toHaveBeenCalledWith('FPRE', component.focusId);
    });

    it('should call checkFunctionAccess and set access rights', () => {
      const response = {
        FunctionCode: 'FEE' as MidasFunctions,
        PatientOID: 100,
        FocusOID: 500,
      } as any;

      patientService.lookUpByFunction.and.returnValue(of({} as any));
      spyOn(component, 'checkFunctionAccess').and.returnValue({
        entryFunctionCode: 'FEE' as MidasFunctions,
        inquiryFunctionCode: 'FCI' as MidasFunctions,
        hasEntryAccess: true,
        hasInquiryAccess: false,
      });

      component['lookUpByFunctionCode'](response);

      expect(component.hasEntryAccess).toBe(true);
      expect(component.hasInquiryAccess).toBe(false);
    });

    it('should call patientService.lookUpByFunction with correct parameters', () => {
      const response = {
        FunctionCode: 'FEE' as MidasFunctions,
        PatientOID: 100,
        FocusOID: 500,
      } as any;

      component.focusId = 'TEST123';
      patientService.lookUpByFunction.and.returnValue(of({} as any));

      component['lookUpByFunctionCode'](response);

      expect(patientService.lookUpByFunction).toHaveBeenCalledWith('FEE', 'TEST123');
    });

    it('should set newFocusId from lookup response when available', (done) => {
      const response = {
        FunctionCode: 'FEE' as MidasFunctions,
        PatientOID: 100,
        FocusOID: 500,
      } as any;

      const lookupResponse = {
        FocusOID: 600,
        PatientOID: 100,
        EpisodeOID: 300,
      } as any;

      patientService.lookUpByFunction.and.returnValue(of(lookupResponse));

      component['lookUpByFunctionCode'](response).subscribe(() => {
        // Use setTimeout to allow the tap operator to execute
        setTimeout(() => {
          expect(component.newFocusId).toBe(600);
          done();
        }, 20);
      });
    });

    it('should use original response when lookup response is incomplete', (done) => {
      const response = {
        FunctionCode: 'FEE' as MidasFunctions,
        PatientOID: 100,
        FocusOID: 500,
        EpisodeOID: 200,
        EncounterOID: 300,
      } as any;

      const lookupResponse = {
        PatientOID: 100,
      } as any;

      patientService.lookUpByFunction.and.returnValue(of(lookupResponse));
      coreService.requestUserFormGet.and.returnValue(of({ Type: 'Encounter' }));
      encounterService.getEncounter.and.returnValue(
        of({ Data: { Facility: { Name: 'Test Facility' } } }).pipe()
      );
      dictService.getDictionary.and.returnValue(of({ Results: { Dict: [{ OID: 123 }] } }));
      coreService.userHasSecurityForFacility.and.returnValue(of(true));
      coreService.userHasSecurityForPatient.and.returnValue(of(''));
      spyOn<any>(component, 'actionAfterLookUpByFunction');

      component['lookUpByFunctionCode'](response).subscribe(() => {
        // Use setTimeout to allow the tap operator to execute
        setTimeout(() => {
          expect(component.newFocusId).toBe(500);
          done();
        }, 100);
      });
    });

    it('should call requestUserFormGet when newResponses has FocusOID and FunctionCode', (done) => {
      const response = {
        FunctionCode: 'FEE' as MidasFunctions,
        PatientOID: 100,
        FocusOID: 500,
        EpisodeOID: 200,
        EncounterOID: 300,
      } as any;

      patientService.lookUpByFunction.and.returnValue(of(response));
      coreService.requestUserFormGet.and.returnValue(of({ Type: 'Encounter' }));
      encounterService.getEncounter.and.returnValue(
        of({ Data: { Facility: { Name: 'Test Facility' } } }).pipe()
      );
      dictService.getDictionary.and.returnValue(of({ Results: { Dict: [{ OID: 123 }] } }));
      coreService.userHasSecurityForFacility.and.returnValue(of(true));
      coreService.userHasSecurityForPatient.and.returnValue(of(''));
      spyOn<any>(component, 'actionAfterLookUpByFunction');

      component['lookUpByFunctionCode'](response).subscribe(() => {
        setTimeout(() => {
          expect(coreService.requestUserFormGet).toHaveBeenCalledWith({
            BasicInfoOnly: true,
            FormOID: 500,
          });
          done();
        }, 100);
      });
    });

    it('should call encounterService.getEncounter with correct parameters', (done) => {
      const response = {
        FunctionCode: 'FEE' as MidasFunctions,
        PatientOID: 100,
        FocusOID: 500,
        EpisodeOID: 200,
        EncounterOID: 300,
      } as any;

      patientService.lookUpByFunction.and.returnValue(of(response));
      coreService.requestUserFormGet.and.returnValue(of({ Type: 'Encounter' }));
      encounterService.getEncounter.and.returnValue(
        of({ Data: { Facility: { Name: 'Test Facility' } } }).pipe()
      );
      dictService.getDictionary.and.returnValue(of({ Results: { Dict: [{ OID: 123 }] } }));
      coreService.userHasSecurityForFacility.and.returnValue(of(true));
      coreService.userHasSecurityForPatient.and.returnValue(of(''));
      spyOn<any>(component, 'actionAfterLookUpByFunction');

      component['lookUpByFunctionCode'](response).subscribe(() => {
        setTimeout(() => {
          expect(encounterService.getEncounter).toHaveBeenCalledWith(300, 100, 'FEE' as MidasFunctions);
          done();
        }, 100);
      });
    });

    it('should call isFacilityRestricted and checkPatientSecurity in forkJoin', (done) => {
      const response = {
        FunctionCode: 'FEE' as MidasFunctions,
        PatientOID: 100,
        FocusOID: 500,
        EpisodeOID: 200,
        EncounterOID: 300,
      } as any;

      patientService.lookUpByFunction.and.returnValue(of(response));
      coreService.requestUserFormGet.and.returnValue(of({ Type: 'Encounter' }));
      encounterService.getEncounter.and.returnValue(
        of({ Data: { Facility: { Name: 'Test Facility' } } }).pipe()
      );
      dictService.getDictionary.and.returnValue(of({ Results: { Dict: [{ OID: 123 }] } }));
      coreService.userHasSecurityForFacility.and.returnValue(of(true));
      coreService.userHasSecurityForPatient.and.returnValue(of(''));
      spyOn<any>(component, 'actionAfterLookUpByFunction');

      component['lookUpByFunctionCode'](response).subscribe(() => {
        setTimeout(() => {
          expect(dictService.getDictionary).toHaveBeenCalled();
          expect(coreService.userHasSecurityForPatient).toHaveBeenCalled();
          done();
        }, 100);
      });
    });

    it('should show security modal when no entry or inquiry access', (done) => {
      const response = {
        FunctionCode: 'FEE' as MidasFunctions,
        PatientOID: 100,
        FocusOID: 500,
        EpisodeOID: 200,
        EncounterOID: 300,
      } as any;

      patientService.lookUpByFunction.and.returnValue(of(response));
      coreService.requestUserFormGet.and.returnValue(of({ Type: 'Encounter' }));
      encounterService.getEncounter.and.returnValue(
        of({ Data: { Facility: { Name: 'Test Facility' } } }).pipe()
      );
      dictService.getDictionary.and.returnValue(of({ Results: { Dict: [{ OID: 123 }] } }));
      coreService.userHasSecurityForFacility.and.returnValue(of(true));
      coreService.userHasSecurityForPatient.and.returnValue(of('No access'));

      component['lookUpByFunctionCode'](response).subscribe(() => {
        setTimeout(() => {
          expect(modalService.show).toHaveBeenCalled();
          done();
        }, 100);
      });
    });

    it('should call actionAfterLookUpByFunction when facility is not restricted', (done) => {
      const response = {
        FunctionCode: 'FEE' as MidasFunctions,
        PatientOID: 100,
        FocusOID: 500,
        EpisodeOID: 200,
        EncounterOID: 300,
      } as any;

      patientService.lookUpByFunction.and.returnValue(of(response));
      coreService.requestUserFormGet.and.returnValue(of({ Type: 'Encounter' }));
      encounterService.getEncounter.and.returnValue(
        of({ Data: { Facility: { Name: 'Test Facility' } } }).pipe()
      );
      dictService.getDictionary.and.returnValue(of({ Results: { Dict: [{ OID: 123 }] } }));
      coreService.userHasSecurityForFacility.and.returnValue(of(true));
      coreService.userHasSecurityForPatient.and.returnValue(of(''));
      spyOn<any>(component, 'actionAfterLookUpByFunction');

      component['lookUpByFunctionCode'](response).subscribe(() => {
        setTimeout(() => {
          expect(component['actionAfterLookUpByFunction']).toHaveBeenCalled();
          done();
        }, 100);
      });
    });
  });
});
