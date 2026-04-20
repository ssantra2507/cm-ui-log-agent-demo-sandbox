import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';

import { FocusUnauthHomeComponent } from './focus-unauth-home.component';
import { AuthenticationService, CoreService, LogoutReason } from 'src/cm-services/public-api';
import { RdeService } from 'src/cm-services/core/rde.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { FocusDefnType } from 'projects/cm-midas-api';

describe('FocusUnauthHomeComponent', () => {
  let component: FocusUnauthHomeComponent;
  let fixture: ComponentFixture<FocusUnauthHomeComponent>;

  const launchFormSubject = new Subject<void>();

  const mockRdeService = {
    isReady: new BehaviorSubject<boolean>(false),
    launchForm: launchFormSubject.asObservable(),
    cleanupHeader: jasmine.createSpy('cleanupHeader'),
    stopTimeout: jasmine.createSpy('stopTimeout'),
    startTimeout: jasmine.createSpy('startTimeout'),
    showFormHeader: jasmine.createSpy('showFormHeader'),
    formEntry: true,
    selectedPatient: { OID: 1 },
    rdeFormName: '',
    timeoutExpired: false,
  };

  const mockCoreService = {
    requestUserFormGet: jasmine.createSpy('requestUserFormGet').and.returnValue(of({})),
  };

  const mockAuthService = {
    logout: jasmine.createSpy('logout'),
  };

  const mockHelpService = {
    loadHelpDocument: jasmine.createSpy('loadHelpDocument'),
  };

  const mockRouter = {
    navigate: jasmine.createSpy('navigate'),
    routeReuseStrategy: { shouldReuseRoute: () => true },
  };

  const buildRoute = (formOID: string | null) => ({
    snapshot: {
      paramMap: convertToParamMap(formOID ? { FormOID: formOID } : {}),
    },
  });

  const configureTestBed = (formOID: string | null = '1') => {
    return TestBed.configureTestingModule({
      declarations: [FocusUnauthHomeComponent],
      providers: [
        { provide: RdeService, useValue: mockRdeService },
        { provide: CoreService, useValue: mockCoreService },
        { provide: AuthenticationService, useValue: mockAuthService },
        { provide: HelpService, useValue: mockHelpService },
        { provide: Router, useValue: mockRouter },
        { provide: ActivatedRoute, useValue: buildRoute(formOID) },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  };

  const createComponent = () => {
    fixture = TestBed.createComponent(FocusUnauthHomeComponent);
    component = fixture.componentInstance;
  };

  const resetSpies = () => {
    mockRdeService.isReady.next(false);
    mockRdeService.cleanupHeader.calls.reset();
    mockRdeService.stopTimeout.calls.reset();
    mockRdeService.startTimeout.calls.reset();
    mockRdeService.showFormHeader.calls.reset();
    mockRdeService.formEntry = true;
    mockRdeService.selectedPatient = { OID: 1 } as any;
    mockRdeService.rdeFormName = '';
    mockCoreService.requestUserFormGet.calls.reset();
    mockAuthService.logout.calls.reset();
    mockHelpService.loadHelpDocument.calls.reset();
    mockRouter.navigate.calls.reset();
  };

  beforeEach(async () => {
    resetSpies();
    await configureTestBed('1');
  });

  beforeEach(() => {
    createComponent();
  });

  describe('INITIAL STATE', () => {
    it('should create the component and set initial property values', () => {
      expect(component).toBeTruthy();
      expect(component.formTitle).toBe('');
      expect(component.formOID).toBeUndefined();
      expect(component.formItem).toBeUndefined();
      expect(component.formType).toBeUndefined();
    });

    it('should set rdeService.isReady to false in constructor', () => {
      expect(mockRdeService.isReady.value).toBeFalse();
    });

    it('should subscribe to launchForm and navigate on emit', () => {
      component.formOID = 42;
      launchFormSubject.next();
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/focus/forms/42']);
    });
  });

  describe('ngOnInit', () => {
    it('should reset rdeService properties and start timeout', () => {
      component.ngOnInit();
      expect(mockRdeService.formEntry).toBeFalse();
      expect(mockRdeService.selectedPatient).toBeNull();
      expect(mockRdeService.startTimeout).toHaveBeenCalledWith('FOCUS');
    });

    it('should parse FormOID from route params', () => {
      component.ngOnInit();
      expect(component.formOID).toBe(1);
    });

    describe('when formOID is valid', () => {
      it('should override routeReuseStrategy and call requestUserFormGet with correct params', () => {
        component.ngOnInit();
        expect(mockRouter.routeReuseStrategy.shouldReuseRoute()).toBeFalse();
        expect(mockCoreService.requestUserFormGet).toHaveBeenCalledWith({
          BasicInfoOnly: true,
          FormOID: 1,
        });
      });

      it('should set formTitle to "Select a Patient" for Patient type and show header', () => {
        const formData = { Type: FocusDefnType.Patient, Name: 'Test Form', AuthenticationRequired: false };
        mockCoreService.requestUserFormGet.and.returnValue(of(formData));
        component.ngOnInit();

        expect(component.formItem).toEqual(formData as any);
        expect(component.formType).toBe(FocusDefnType.Patient);
        expect(component.formTitle).toBe('Select a Patient');
        expect(mockRdeService.rdeFormName).toBe('Test Form');
        expect(mockRdeService.showFormHeader).toHaveBeenCalledWith(true);
        expect(mockRdeService.isReady.value).toBeTrue();
      });

      it('should set formTitle to "Select a Patient and Encounter" for Encounter type', () => {
        const formData = { Type: FocusDefnType.Encounter, Name: 'Enc Form', AuthenticationRequired: false };
        mockCoreService.requestUserFormGet.and.returnValue(of(formData));
        component.ngOnInit();

        expect(component.formTitle).toBe('Select a Patient and Encounter');
        expect(mockRdeService.isReady.value).toBeTrue();
      });

      it('should logout when validateFormOID returns false (AuthenticationRequired)', () => {
        const formData = { Type: FocusDefnType.Patient, AuthenticationRequired: true };
        mockCoreService.requestUserFormGet.and.returnValue(of(formData));
        component.ngOnInit();

        expect(mockAuthService.logout).toHaveBeenCalledWith(LogoutReason.Manual);
        expect(mockRdeService.showFormHeader).not.toHaveBeenCalled();
      });

      it('should logout when validateFormOID returns false (invalid type)', () => {
        const formData = { Type: FocusDefnType.Process, AuthenticationRequired: false };
        mockCoreService.requestUserFormGet.and.returnValue(of(formData));
        component.ngOnInit();

        expect(mockAuthService.logout).toHaveBeenCalledWith(LogoutReason.Manual);
        expect(mockRdeService.isReady.value).toBeFalse();
      });

      it('should logout on requestUserFormGet error', () => {
        mockCoreService.requestUserFormGet.and.returnValue(throwError(() => new Error('API error')));
        component.ngOnInit();
        expect(mockAuthService.logout).toHaveBeenCalledWith(LogoutReason.Manual);
      });
    });

    describe('when formOID is falsy (0 or NaN)', () => {
      beforeEach(async () => {
        TestBed.resetTestingModule();
        resetSpies();
        await configureTestBed(null);
        createComponent();
      });

      it('should logout when formOID is 0/NaN', () => {
        component.ngOnInit();
        expect(component.formOID).toBeFalsy();
        expect(mockAuthService.logout).toHaveBeenCalledWith(LogoutReason.Manual);
        expect(mockCoreService.requestUserFormGet).not.toHaveBeenCalled();
      });
    });
  });

  describe('validateFormOID', () => {
    it('should return true for Patient type without auth required', () => {
      component.formItem = { AuthenticationRequired: false, Type: FocusDefnType.Patient } as any;
      component.formType = FocusDefnType.Patient;
      expect(component.validateFormOID()).toBeTrue();
      expect(mockAuthService.logout).not.toHaveBeenCalled();
    });

    it('should return true for Encounter type without auth required', () => {
      component.formItem = { AuthenticationRequired: false, Type: FocusDefnType.Encounter } as any;
      component.formType = FocusDefnType.Encounter;
      expect(component.validateFormOID()).toBeTrue();
    });

    it('should return false and logout when AuthenticationRequired is true', () => {
      component.formItem = { AuthenticationRequired: true, Type: FocusDefnType.Patient } as any;
      component.formType = FocusDefnType.Patient;

      expect(component.validateFormOID()).toBeFalse();
      expect(mockAuthService.logout).toHaveBeenCalledWith(LogoutReason.Manual);
    });

    it('should return false and logout when formType is neither Patient nor Encounter', () => {
      component.formItem = { AuthenticationRequired: false, Type: FocusDefnType.Process } as any;
      component.formType = FocusDefnType.Process;

      expect(component.validateFormOID()).toBeFalse();
      expect(mockAuthService.logout).toHaveBeenCalledWith(LogoutReason.Manual);
    });
  });

  describe('loadHelpDocument', () => {
    it('should load Lookup_FocusPatient help for Patient type', () => {
      component.formType = FocusDefnType.Patient;
      component.loadHelpDocument();
      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('Lookup_FocusPatient');
    });

    it('should load Lookup_FocusEncounter help for Encounter type', () => {
      component.formType = FocusDefnType.Encounter;
      component.loadHelpDocument();
      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('Lookup_FocusEncounter');
    });

    it('should load Lookup_FocusLookup help for any other type (default)', () => {
      component.formType = FocusDefnType.Process;
      component.loadHelpDocument();
      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('Lookup_FocusLookup');
    });

    it('should load default help when formType is undefined', () => {
      component.formType = undefined;
      component.loadHelpDocument();
      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('Lookup_FocusLookup');
    });
  });

  describe('ngOnDestroy', () => {
    it('should cleanup rdeService, unsubscribe launchForm, and call super.ngOnDestroy', () => {
      const superDestroySpy = spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'ngOnDestroy');
      component.ngOnDestroy();

      expect(mockRdeService.cleanupHeader).toHaveBeenCalled();
      expect(mockRdeService.stopTimeout).toHaveBeenCalled();
      expect(superDestroySpy).toHaveBeenCalled();
    });
  });
});
