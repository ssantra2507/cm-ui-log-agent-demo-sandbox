import { TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';
import {
  CoreService as ApiCoreService,
  EmployeeService as ApiEmployeeService,
  RDEService as ApiRDEService,
} from 'projects/cm-midas-api';
import { BsModalService } from 'ngx-bootstrap/modal';
import { AuthenticationService } from './authentication.service';
import { PatientService } from '../public-api';
import { SessionStorageService } from './session-storage.service';
import { RdeService, RdeFormStateParameters } from './rde.service';
import { RDEFormTypeWithMandatory } from 'src/cm-model/form-definition';

// ─── helpers ──────────────────────────────────────────────────────────────────

function buildService(options: {
  formOptions?: any;
  rdeTimeoutParam?: string;
  focusTimeoutParam?: string;
  sessionParams?: RdeFormStateParameters | null;
  isAppModeRDE?: boolean;
  isGuestUser?: boolean;
  /** overrides for individual site parameters (by legacy parameter name) */
  siteParams?: Record<string, string | undefined>;
  /** inject `null` for ApiCoreService (covers the `apiCoreService?.` guard) */
  nullApiCore?: boolean;
} = {}): {
  service: RdeService;
  apiRdeSpy: jasmine.SpyObj<ApiRDEService>;
  apiCoreSpy: jasmine.SpyObj<ApiCoreService>;
  modalSpy: any;
  authSpy: any;
  patientSpy: jasmine.SpyObj<PatientService>;
  sessionSpy: jasmine.SpyObj<SessionStorageService>;
  employeeSpy: jasmine.SpyObj<ApiEmployeeService>;
} {
  const rdeTimeout  = options.rdeTimeoutParam   ?? '1200';
  const focusTimeout = options.focusTimeoutParam ?? '1200';
  // `in` (not `??`) so a caller can pass `formOptions: null` to exercise the falsy-formOptions branch
  const formOpts = 'formOptions' in options ? options.formOptions : {
    RDERiskScreen: true,
    RDEPatrelScreen: false,
    RDEEmployeeScreen: false,
    FacilityIsDictionary: true,
    RDEGeneralInstructions: '',
    EventDateHelpText: '',
    FacilityHelpText: '',
    OccurredOnHelpText: '',
    RDERiskDescription: '',
    RDEPatrelDescription: '',
  };

  const apiRdeSpy = jasmine.createSpyObj<ApiRDEService>('ApiRDEService', [
    'getFormList', 'getFormInfo', 'getFormOptions', 'saveForm', 'setFileLinks',
    'getUserFormDefnRDEMandGet', 'getUserFormDefnRDEFields', 'userFormDefnRDEUnload', 'getUserFormDefnRDEGrids',
  ]);
  apiRdeSpy.getFormList.and.returnValue(of(null) as any);
  apiRdeSpy.getFormInfo.and.returnValue(of(null) as any);
  apiRdeSpy.getFormOptions.and.returnValue(of(formOpts) as any);
  apiRdeSpy.saveForm.and.returnValue(of(null) as any);
  apiRdeSpy.setFileLinks.and.returnValue(of(null) as any);
  apiRdeSpy.getUserFormDefnRDEMandGet.and.returnValue(of({ Fields: [] }) as any);
  apiRdeSpy.getUserFormDefnRDEFields.and.returnValue(of(null) as any);
  apiRdeSpy.userFormDefnRDEUnload.and.returnValue(of(true) as any);
  apiRdeSpy.getUserFormDefnRDEGrids.and.returnValue(of({ Grids: [] }) as any);

  const apiCoreSpy = jasmine.createSpyObj<ApiCoreService>('ApiCoreService', ['getSiteParameter']);
  apiCoreSpy.getSiteParameter.and.callFake(((param: string) => {
    if (options.siteParams && param in options.siteParams) {
      const value = options.siteParams[param];
      return value === undefined ? undefined : of(value);
    }
    if (param === 'TIMEOUT - RDE WEB APP')           return of(rdeTimeout);
    if (param === 'TIMEOUT - FOCUS STUDY WEB APP')   return of(focusTimeout);
    if (param === 'RDE IGNORE DISCH DATE ENC TYPE')  return of('N');
    return of('');
  }) as any);

  const modalSpy = {
    getModalsCount: jasmine.createSpy('getModalsCount').and.returnValue(0),
    hide: jasmine.createSpy('hide'),
  };

  const authSpy = {
    isGuestUser:    jasmine.createSpy('isGuestUser').and.returnValue(options.isGuestUser ?? false),
    isAppModeRDE:   jasmine.createSpy('isAppModeRDE').and.returnValue(options.isAppModeRDE ?? true),
    clearAppMode:   jasmine.createSpy('clearAppMode'),
    logoutEvent:    new Subject<void>().asObservable(),
  };

  const patientSpy = jasmine.createSpyObj<PatientService>('PatientService', ['clearPatient']);

  const sessionSpy = jasmine.createSpyObj<SessionStorageService>('SessionStorageService', ['getItemAsValue', 'setItem']);
  sessionSpy.getItemAsValue.and.returnValue(options.sessionParams ?? null);

  const employeeSpy = jasmine.createSpyObj<ApiEmployeeService>('ApiEmployeeService', [
    'getEmployeeByName', 'getEmployeeByNumber',
  ]);
  employeeSpy.getEmployeeByName.and.returnValue(of(null) as any);
  employeeSpy.getEmployeeByNumber.and.returnValue(of(null) as any);

  TestBed.configureTestingModule({
    providers: [
      RdeService,
      { provide: ApiRDEService,         useValue: apiRdeSpy   },
      { provide: ApiCoreService,        useValue: options.nullApiCore ? null : apiCoreSpy },
      { provide: BsModalService,        useValue: modalSpy    },
      { provide: AuthenticationService, useValue: authSpy     },
      { provide: PatientService,        useValue: patientSpy  },
      { provide: SessionStorageService, useValue: sessionSpy  },
      { provide: ApiEmployeeService,    useValue: employeeSpy },
    ],
  });

  return {
    service: TestBed.inject(RdeService),
    apiRdeSpy,
    apiCoreSpy,
    modalSpy,
    authSpy,
    patientSpy,
    sessionSpy,
    employeeSpy,
  };
}

// ─── describe ─────────────────────────────────────────────────────────────────

describe('RdeService', () => {
  let service: RdeService;
  let apiRdeSpy: jasmine.SpyObj<ApiRDEService>;
  let apiCoreSpy: jasmine.SpyObj<ApiCoreService>;
  let modalSpy: any;
  let authSpy: any;
  let patientSpy: jasmine.SpyObj<PatientService>;
  let sessionSpy: jasmine.SpyObj<SessionStorageService>;
  let employeeSpy: jasmine.SpyObj<ApiEmployeeService>;

  beforeEach(() => {
    ({ service, apiRdeSpy, apiCoreSpy, modalSpy, authSpy, patientSpy, sessionSpy, employeeSpy } = buildService());
  });

  // ─── INITIAL STATE ──────────────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });
    it('formPreviewMode defaults to false', () => {
      expect(service.formPreviewMode).toBeFalse();
    });
    it('selectedPatient defaults to null', () => {
      expect(service.selectedPatient).toBeNull();
    });
    it('formEntry defaults to false', () => {
      expect(service.formEntry).toBeFalse();
    });
    it('timeoutKeepAlive defaults to false', () => {
      expect(service.timeoutKeepAlive).toBeFalse();
    });
    it('should restore RdeFormParams from session storage when present', () => {
      const params = { PatientOID: 99 } as RdeFormStateParameters;
      TestBed.resetTestingModule();
      const { service: svc } = buildService({ sessionParams: params });
      let emitted: RdeFormStateParameters;
      svc.getFormStateParams().subscribe(v => emitted = v);
      expect(emitted.PatientOID).toBe(99);
    });
    it('should NOT set form state params when sessionStorage returns null', () => {
      let emitted: RdeFormStateParameters;
      service.getFormStateParams().subscribe(v => emitted = v);
      expect(emitted).toBeNull();
    });
  });

  // ─── loadSiteParameters (via constructor state) ─────────────────────────────

  describe('loadSiteParameters — timeout parameters', () => {
    it('should set TimeoutRDEWebApp to 1200 when param is empty string', () => {
      TestBed.resetTestingModule();
      const { service: svc } = buildService({ rdeTimeoutParam: '' });
      expect(svc.siteParameters.TimeoutRDEWebApp).toBe(1200);
    });
    it('should set TimeoutRDEWebApp to the numeric value when param is non-empty', () => {
      TestBed.resetTestingModule();
      const { service: svc } = buildService({ rdeTimeoutParam: '600' });
      expect(svc.siteParameters.TimeoutRDEWebApp).toBe(600);
    });
    it('should set TimeoutFocusStudyWebApp to 1200 when param is empty string', () => {
      TestBed.resetTestingModule();
      const { service: svc } = buildService({ focusTimeoutParam: '' });
      expect(svc.siteParameters.TimeoutFocusStudyWebApp).toBe(1200);
    });
    it('should set TimeoutFocusStudyWebApp to the numeric value when param is non-empty', () => {
      TestBed.resetTestingModule();
      const { service: svc } = buildService({ focusTimeoutParam: '900' });
      expect(svc.siteParameters.TimeoutFocusStudyWebApp).toBe(900);
    });
    it('should set _isRdeAccessLoaded to true after formOptions load', () => {
      expect(service.isRdeAccessLoaded).toBeTrue();
    });
  });

  describe('loadSiteParameters — formOptions branches', () => {
    it('should set rdeAccess true when RDERiskScreen is true', () => {
      TestBed.resetTestingModule();
      const { service: svc } = buildService({ formOptions: { RDERiskScreen: true, RDEPatrelScreen: false } });
      expect(svc.rdeAccess).toBeTrue();
    });
    it('should set rdeAccess true when RDEPatrelScreen is true', () => {
      TestBed.resetTestingModule();
      const { service: svc } = buildService({ formOptions: { RDERiskScreen: false, RDEPatrelScreen: true } });
      expect(svc.rdeAccess).toBeTrue();
    });
    it('should keep rdeAccess false when both screens are false', () => {
      TestBed.resetTestingModule();
      const { service: svc } = buildService({ formOptions: { RDERiskScreen: false, RDEPatrelScreen: false } });
      expect(svc.rdeAccess).toBeFalse();
    });
    it('should set singleFormType to "risk" when only risk is active', () => {
      TestBed.resetTestingModule();
      const { service: svc } = buildService({ formOptions: { RDERiskScreen: true, RDEPatrelScreen: false } });
      expect(svc.singleFormType).toBe('risk');
      expect(svc.singleFormTypeDisplayText).toBe('Risk Events');
    });
    it('should set singleFormType to "pt-relation" when only patrel is active', () => {
      TestBed.resetTestingModule();
      const { service: svc } = buildService({ formOptions: { RDERiskScreen: false, RDEPatrelScreen: true } });
      expect(svc.singleFormType).toBe('pt-relation');
      expect(svc.singleFormTypeDisplayText).toBe('Patient Relations Events');
    });
    it('should set EventDateHelp when EventDateHelpText is truthy', () => {
      TestBed.resetTestingModule();
      const { service: svc } = buildService({
        formOptions: { RDERiskScreen: false, RDEPatrelScreen: false, EventDateHelpText: 'Custom Help' },
      });
      expect(svc.siteParameters.RDEEventDateHelp).toBe('Custom Help');
    });
    it('should NOT change EventDateHelp when EventDateHelpText is falsy', () => {
      TestBed.resetTestingModule();
      const defaultHelp = 'Enter the date the event occurred.';
      const { service: svc } = buildService({
        formOptions: { RDERiskScreen: false, RDEPatrelScreen: false, EventDateHelpText: '' },
      });
      expect(svc.siteParameters.RDEEventDateHelp).toBe(defaultHelp);
    });
    it('should set RDEIgnoreDischDateEncTypes to true when param is Y', () => {
      TestBed.resetTestingModule();
      const { service: svc } = buildService({ siteParams: { 'RDE IGNORE DISCH DATE ENC TYPE': 'Y' } });
      expect(svc.siteParameters.RDEIgnoreDischDateEncTypes).toBeTrue();
    });
    it('should set RDEIgnoreDischDateEncTypes to false when param is not Y', () => {
      expect(service.siteParameters.RDEIgnoreDischDateEncTypes).toBeFalse();
    });
    it('should copy the individual RDE string site parameters', () => {
      TestBed.resetTestingModule();
      const { service: svc } = buildService({
        siteParams: {
          'RDE ENCOUNTER POST INCIDENT DISPLAY CRITERIA': 'CRIT',
          'RDE HOME PAGE URL': 'https://home',
          'RDE RELATED FACILITIES FOR PATIENT LOOKUP': 'FAC1,FAC2',
          'RDE WEB PATH': '/rde',
        },
      });
      expect(svc.siteParameters.RDEEncounterPostIncidentDisplayCriteria).toBe('CRIT');
      expect(svc.siteParameters.RDEHomePageURL).toBe('https://home');
      expect(svc.siteParameters.RDERelatedFacilitiesForPatientLookup).toBe('FAC1,FAC2');
      expect(svc.siteParameters.RDEWebPath).toBe('/rde');
    });
    it('should tolerate getSiteParameter returning no observable (optional-chained subscribe)', () => {
      TestBed.resetTestingModule();
      const { service: svc } = buildService({
        siteParams: {
          'TIMEOUT - RDE WEB APP': undefined,
          'TIMEOUT - FOCUS STUDY WEB APP': undefined,
          'RDE ENCOUNTER POST INCIDENT DISPLAY CRITERIA': undefined,
          'RDE HOME PAGE URL': undefined,
          'RDE IGNORE DISCH DATE ENC TYPE': undefined,
          'RDE RELATED FACILITIES FOR PATIENT LOOKUP': undefined,
          'RDE WEB PATH': undefined,
        },
      });
      expect(svc.siteParameters.TimeoutRDEWebApp).toBe(1200);
      expect(svc.siteParameters.TimeoutFocusStudyWebApp).toBe(1200);
      expect(svc.siteParameters.RDEHomePageURL).toBe('');
      expect(svc.siteParameters.RDEIgnoreDischDateEncTypes).toBeFalse();
    });
    it('should tolerate a null ApiCoreService and still load form options', () => {
      TestBed.resetTestingModule();
      const { service: svc, apiRdeSpy: rdeSpy } = buildService({ nullApiCore: true });
      expect(svc.siteParameters.TimeoutRDEWebApp).toBe(1200);
      expect(rdeSpy.getFormOptions).toHaveBeenCalledWith(0);
      expect(svc.isRdeAccessLoaded).toBeTrue();
    });
    it('should set rdeAccess true when only RDEEmployeeScreen is true', () => {
      TestBed.resetTestingModule();
      const { service: svc } = buildService({
        formOptions: { RDERiskScreen: false, RDEPatrelScreen: false, RDEEmployeeScreen: true },
      });
      expect(svc.rdeAccess).toBeTrue();
      expect(svc.siteParameters.RDEEmployeeScreenActive).toBeTrue();
    });
    it('should set singleFormType to "employee-health" when only employee health is active', () => {
      TestBed.resetTestingModule();
      const { service: svc } = buildService({
        formOptions: { RDERiskScreen: false, RDEPatrelScreen: false, RDEEmployeeScreen: true },
      });
      expect(svc.singleFormType).toBe('employee-health');
      expect(svc.singleFormTypeDisplayText).toBe('Employee Health Events');
    });
    it('should leave singleFormType unset when all three screens are active', () => {
      TestBed.resetTestingModule();
      const { service: svc } = buildService({
        formOptions: { RDERiskScreen: true, RDEPatrelScreen: true, RDEEmployeeScreen: true },
      });
      expect(svc.rdeAccess).toBeTrue();
      expect(svc.singleFormType).toBeUndefined();
      expect(svc.singleFormTypeDisplayText).toBeUndefined();
    });
    it('should leave singleFormType unset when risk and employee health are active but patrel is not', () => {
      TestBed.resetTestingModule();
      const { service: svc } = buildService({
        formOptions: { RDERiskScreen: true, RDEPatrelScreen: false, RDEEmployeeScreen: true },
      });
      expect(svc.singleFormType).toBeUndefined();
    });
    it('should leave singleFormType unset when patrel and employee health are active but risk is not', () => {
      TestBed.resetTestingModule();
      const { service: svc } = buildService({
        formOptions: { RDERiskScreen: false, RDEPatrelScreen: true, RDEEmployeeScreen: true },
      });
      expect(svc.singleFormType).toBeUndefined();
    });
    it('should leave singleFormType unset when risk and patrel are active but employee health is not', () => {
      TestBed.resetTestingModule();
      const { service: svc } = buildService({
        formOptions: { RDERiskScreen: true, RDEPatrelScreen: true, RDEEmployeeScreen: false },
      });
      expect(svc.singleFormType).toBeUndefined();
    });
    it('should copy FacilityIsDictionary, general instructions and the custom help texts', () => {
      TestBed.resetTestingModule();
      const { service: svc } = buildService({
        formOptions: {
          RDERiskScreen: false,
          RDEPatrelScreen: false,
          RDEEmployeeScreen: false,
          FacilityIsDictionary: false,
          RDEGeneralInstructions: 'Read me',
          FacilityHelpText: 'Facility help',
          OccurredOnHelpText: 'Occurred-on help',
        },
      });
      expect(svc.siteParameters.FacilityIsDictionary).toBeFalse();
      expect(svc.siteParameters.RDEGeneralInstructions).toBe('Read me');
      expect(svc.siteParameters.RDEFacilityHelp).toBe('Facility help');
      expect(svc.siteParameters.RDEAffectedIndividualHelp).toBe('Occurred-on help');
    });
    it('should copy the module descriptions when present', () => {
      TestBed.resetTestingModule();
      const { service: svc } = buildService({
        formOptions: {
          RDERiskScreen: false,
          RDEPatrelScreen: false,
          RDEEmployeeScreen: false,
          RDERiskDescription: 'Risk desc',
          RDEPatrelDescription: 'Patrel desc',
          RDEEmployeeHealthDescription: 'EH desc',
        },
      });
      expect(svc.siteParameters.RDERiskDescription).toBe('Risk desc');
      expect(svc.siteParameters.RDEPatrelDescription).toBe('Patrel desc');
      expect(svc.siteParameters.RDEEmployeeHealthDescription).toBe('EH desc');
    });
    it('should default RDERiskDescription and RDEPatrelDescription to empty when falsy', () => {
      TestBed.resetTestingModule();
      const { service: svc } = buildService({
        formOptions: { RDERiskScreen: false, RDEPatrelScreen: false, RDERiskDescription: undefined, RDEPatrelDescription: undefined },
      });
      expect(svc.siteParameters.RDERiskDescription).toBe('');
      expect(svc.siteParameters.RDEPatrelDescription).toBe('');
      expect(svc.siteParameters.RDEEmployeeHealthDescription).toBe('');
    });
    it('should handle null formOptions without throwing and leave the defaults in place', () => {
      TestBed.resetTestingModule();
      const { service: svc } = buildService({ formOptions: null });
      expect(svc).toBeTruthy();
      expect(svc.isRdeAccessLoaded).toBeTrue();
      expect(svc.rdeAccess).toBeFalse();
      expect(svc.singleFormType).toBeUndefined();
      expect(svc.siteParameters.FacilityIsDictionary).toBeTrue();
      expect(svc.siteParameters.RDEEventDateHelp).toBe('Enter the date the event occurred.');
    });
  });

  // ─── rdeFormName getter / setter ────────────────────────────────────────────

  describe('rdeFormName', () => {
    it('getter returns the current rdeFormName', () => {
      service['_rdeFormName'] = 'TestForm';
      expect(service.rdeFormName).toBe('TestForm');
    });
    it('setter updates _rdeFormName', () => {
      service.rdeFormName = 'NewForm';
      expect(service['_rdeFormName']).toBe('NewForm');
    });
  });

  // ─── isRdeAccessLoaded getter ───────────────────────────────────────────────

  describe('isRdeAccessLoaded', () => {
    it('returns the current _isRdeAccessLoaded value', () => {
      service['_isRdeAccessLoaded'] = false;
      expect(service.isRdeAccessLoaded).toBeFalse();
      service['_isRdeAccessLoaded'] = true;
      expect(service.isRdeAccessLoaded).toBeTrue();
    });
  });

  // ─── API delegation ─────────────────────────────────────────────────────────

  describe('getFormList', () => {
    it('should delegate to apiRdeService.getFormList', () => {
      service.getFormList('RSK');
      expect(apiRdeSpy.getFormList).toHaveBeenCalled();
    });
    it('should pass isGuestUser from authenticationService', () => {
      authSpy.isGuestUser.and.returnValue(true);
      service.getFormList('RSK');
      expect(apiRdeSpy.getFormList).toHaveBeenCalledWith('RSK', true);
    });
    it('should pass module and auth correctly', () => {
      authSpy.isGuestUser.and.returnValue(false);
      service.getFormList('PTRL');
      expect(apiRdeSpy.getFormList).toHaveBeenCalledWith('PTRL', false);
    });
  });

  describe('getFormInfo', () => {
    it('should delegate to apiRdeService.getFormInfo with correct formOID', () => {
      service.getFormInfo(42);
      expect(apiRdeSpy.getFormInfo).toHaveBeenCalledWith(42);
    });
    it('should return the Observable', () => {
      const obs = of({ FormOID: 1 }) as any;
      apiRdeSpy.getFormInfo.and.returnValue(obs);
      expect(service.getFormInfo(1)).toBe(obs);
    });
  });

  describe('getFormOptions', () => {
    it('should delegate to apiRdeService.getFormOptions', () => {
      service.getFormOptions(5);
      expect(apiRdeSpy.getFormOptions).toHaveBeenCalledWith(5);
    });
  });

  describe('postRDEUserForm', () => {
    it('should delegate to apiRdeService.saveForm', () => {
      const payload = { OID: 1 } as any;
      service.postRDEUserForm(payload, 99);
      expect(apiRdeSpy.saveForm).toHaveBeenCalledWith(99, payload);
    });
    it('should return the Observable', () => {
      const obs = of({ SaveSuccess: true }) as any;
      apiRdeSpy.saveForm.and.returnValue(obs);
      expect(service.postRDEUserForm({} as any, 1)).toBe(obs);
    });
  });

  describe('setFileLinks', () => {
    it('should delegate to apiRdeService.setFileLinks with wrapped payload', () => {
      const payload = [{ OID: 1 }] as any;
      const params  = { PatientOID: 5 } as any;
      service.setFileLinks(payload, params);
      expect(apiRdeSpy.setFileLinks).toHaveBeenCalledWith({ Item1: params, Item2: payload });
    });
  });

  // ─── closeAllModals ─────────────────────────────────────────────────────────

  describe('closeAllModals', () => {
    it('should return Observable<true>', (done) => {
      service.closeAllModals().subscribe(v => { expect(v).toBeTrue(); done(); });
    });
    it('should NOT call hide when modal count is 0', () => {
      modalSpy.getModalsCount.and.returnValue(0);
      service.closeAllModals().subscribe();
      expect(modalSpy.hide).not.toHaveBeenCalled();
    });
    it('should call hide once when modal count is 1', () => {
      modalSpy.getModalsCount.and.returnValue(1);
      service.closeAllModals().subscribe();
      expect(modalSpy.hide).toHaveBeenCalledTimes(1);
      expect(modalSpy.hide).toHaveBeenCalledWith(1);
    });
    it('should call hide for each modal when count is 3', () => {
      modalSpy.getModalsCount.and.returnValue(3);
      service.closeAllModals().subscribe();
      expect(modalSpy.hide).toHaveBeenCalledTimes(3);
    });
  });

  // ─── showFormHeader ─────────────────────────────────────────────────────────

  describe('showFormHeader', () => {
    it('should set rdeFormHeaderPrefix to "Form Selected " when isAppModeRDE is true', () => {
      authSpy.isAppModeRDE.and.returnValue(true);
      service.showFormHeader(true);
      expect(service.rdeFormHeaderPrefix).toBe('Form Selected ');
    });
    it('should set rdeFormHeaderPrefix to "Focus" when isAppModeRDE is false', () => {
      authSpy.isAppModeRDE.and.returnValue(false);
      service.showFormHeader(true);
      expect(service.rdeFormHeaderPrefix).toBe('Focus');
    });
    it('should emit the canSelectedForm value on notifyFormHeader', () => {
      spyOn(service.notifyFormHeader, 'emit');
      service.showFormHeader(false);
      expect(service.notifyFormHeader.emit).toHaveBeenCalledWith(false);
    });
  });

  // ─── getTimeoutDisplay ──────────────────────────────────────────────────────

  describe('getTimeoutDisplay', () => {
    it('should return "20:00 Until Timeout" at 0 seconds elapsed (timeout=1200)', () => {
      service['timeout'] = 1200;
      expect(service.getTimeoutDisplay(0)).toBe('20:00 Until Timeout');
    });
    it('should return "19:00 Until Timeout" at 60 seconds elapsed', () => {
      service['timeout'] = 1200;
      expect(service.getTimeoutDisplay(60)).toBe('19:00 Until Timeout');
    });
    it('should return "00:00 Until Timeout" when fully elapsed', () => {
      service['timeout'] = 1200;
      expect(service.getTimeoutDisplay(1200)).toBe('00:00 Until Timeout');
    });
    it('should pad minutes and seconds with leading zeros', () => {
      service['timeout'] = 1200;
      const result = service.getTimeoutDisplay(0);
      expect(result).toMatch(/^\d{2}:\d{2} Until Timeout$/);
    });
    it('should handle non-round seconds correctly', () => {
      service['timeout'] = 1200;
      const result = service.getTimeoutDisplay(65);
      expect(result).toBe('18:55 Until Timeout');
    });
  });

  // ─── startTimeout ───────────────────────────────────────────────────────────

  describe('startTimeout', () => {
    beforeEach(() => {
      // Replace real intervals with controllable subjects
      service['timeElapsed']           = new Subject<number>() as any;
      service['timeoutKeepAliveCheck'] = new Subject<number>() as any;
    });

    it('should set appMode to the provided value', () => {
      service.startTimeout('RDE');
      expect(service.appMode).toBe('RDE');
    });
    it('should call authenticationService.clearAppMode', () => {
      service.startTimeout('RDE');
      expect(authSpy.clearAppMode).toHaveBeenCalled();
    });
    it('should set timeout to TimeoutRDEWebApp for RDE mode', () => {
      service.siteParameters.TimeoutRDEWebApp = 600;
      service.startTimeout('RDE');
      expect(service['timeout']).toBe(600);
    });
    it('should set timeout to TimeoutFocusStudyWebApp for non-RDE mode', () => {
      service.siteParameters.TimeoutFocusStudyWebApp = 900;
      service.startTimeout('FOCUS');
      expect(service['timeout']).toBe(900);
    });
    it('should set timeoutExpired to false', () => {
      service.timeoutExpired = true;
      service.startTimeout('RDE');
      expect(service.timeoutExpired).toBeFalse();
    });
    it('should create timeoutSubscription', () => {
      service.startTimeout('RDE');
      expect(service['timeoutSubscription']).toBeTruthy();
    });
    it('should set timeoutExpired to true when val > timeout', () => {
      // Replace timeElapsed before startTimeout so the subscription is on our Subject.
      // Set timeout AFTER startTimeout (startTimeout overwrites it from siteParameters).
      const timeSubject = new Subject<number>();
      service['timeElapsed'] = timeSubject;
      service.startTimeout('RDE');
      service['timeout'] = 5; // override after startTimeout sets it from siteParameters
      timeSubject.next(10);   // 10 > 5 → triggers expiry
      expect(service.timeoutExpired).toBeTrue();
    });
    it('should call stopTimeout when val > timeout', () => {
      const stopSpy = spyOn(service, 'stopTimeout').and.callFake(() => {});
      const timeSubject = new Subject<number>();
      service['timeElapsed'] = timeSubject;
      service.startTimeout('RDE');
      service['timeout'] = 5; // override after startTimeout sets it from siteParameters
      timeSubject.next(10);
      expect(stopSpy).toHaveBeenCalled();
    });
    it('should reset timeout when keepalive fires and timeoutKeepAlive is true', () => {
      const resetSpy = spyOn(service, 'resetTimeout').and.callFake(() => {});
      service.startTimeout('RDE');
      service.timeoutKeepAlive = true;
      (service['timeoutKeepAliveCheck'] as Subject<number>).next(0);
      expect(resetSpy).toHaveBeenCalled();
      expect(service.timeoutKeepAlive).toBeFalse();
    });
    it('should NOT call resetTimeout when timeoutKeepAlive is false', () => {
      const resetSpy = spyOn(service, 'resetTimeout').and.callFake(() => {});
      service.startTimeout('RDE');
      service.timeoutKeepAlive = false;
      (service['timeoutKeepAliveCheck'] as Subject<number>).next(0);
      expect(resetSpy).not.toHaveBeenCalled();
    });
  });

  // ─── stopTimeout ────────────────────────────────────────────────────────────

  describe('stopTimeout', () => {
    beforeEach(() => {
      // Set up closed=false subscriptions manually
      service['timeoutSubscription']         = { closed: false, unsubscribe: jasmine.createSpy('unsub1') } as any;
      service['timeoutKeepAliveSubscription'] = { closed: false, unsubscribe: jasmine.createSpy('unsub2') } as any;
    });

    it('should unsubscribe timeoutSubscription when not closed', () => {
      service.timeoutExpired = false;
      service.stopTimeout();
      expect(service['timeoutSubscription'].unsubscribe).toHaveBeenCalled();
    });
    it('should unsubscribe timeoutKeepAliveSubscription when not closed', () => {
      service.timeoutExpired = false;
      service.stopTimeout();
      expect(service['timeoutKeepAliveSubscription'].unsubscribe).toHaveBeenCalled();
    });
    it('should NOT unsubscribe already-closed subscriptions', () => {
      service['timeoutSubscription']         = { closed: true, unsubscribe: jasmine.createSpy('unsub1') } as any;
      service['timeoutKeepAliveSubscription'] = { closed: true, unsubscribe: jasmine.createSpy('unsub2') } as any;
      service.timeoutExpired = false;
      service.stopTimeout();
      expect(service['timeoutSubscription'].unsubscribe).not.toHaveBeenCalled();
    });
    it('should emit getTimeoutDisplay(0) on remainingTime when NOT expired', () => {
      service.timeoutExpired = false;
      const emissions: string[] = [];
      service.remainingTime.subscribe(v => emissions.push(v));
      service.stopTimeout();
      expect(emissions[emissions.length - 1]).toContain('Until Timeout');
    });
    it('should call closeAllModals when timeout IS expired', () => {
      service.timeoutExpired = true;
      const closeSpy = spyOn(service, 'closeAllModals').and.returnValue(of(true));
      service.stopTimeout();
      expect(closeSpy).toHaveBeenCalled();
    });
    it('should emit "Session has expired." when timeout IS expired', () => {
      service.timeoutExpired = true;
      spyOn(service, 'closeAllModals').and.returnValue(of(true));
      service.notifyFormHeader.closed = true;
      const emissions: string[] = [];
      service.remainingTime.subscribe(v => emissions.push(v));
      service.stopTimeout();
      expect(emissions).toContain('Session has expired.');
    });
    it('should clean up the header when expired and notifyFormHeader is still open', () => {
      service.timeoutExpired = true;
      spyOn(service, 'closeAllModals').and.returnValue(of(true));
      const cleanupSpy = spyOn(service, 'cleanupHeader').and.callFake(() => {});
      service.notifyFormHeader.closed = false;
      service.stopTimeout();
      expect(cleanupSpy).toHaveBeenCalled();
    });
    it('should NOT clean up the header when expired and notifyFormHeader is closed', () => {
      service.timeoutExpired = true;
      spyOn(service, 'closeAllModals').and.returnValue(of(true));
      const cleanupSpy = spyOn(service, 'cleanupHeader').and.callFake(() => {});
      service.notifyFormHeader.closed = true;
      service.stopTimeout();
      expect(cleanupSpy).not.toHaveBeenCalled();
    });
  });

  // ─── resetTimeout / toggleTimeoutCheck ─────────────────────────────────────

  describe('resetTimeout', () => {
    it('should call stopTimeout and then startTimeout with current appMode', () => {
      const stopSpy  = spyOn(service, 'stopTimeout').and.callFake(() => {});
      const startSpy = spyOn(service, 'startTimeout').and.callFake(() => {});
      service.appMode = 'RDE';
      service.resetTimeout();
      expect(stopSpy).toHaveBeenCalled();
      expect(startSpy).toHaveBeenCalledWith('RDE');
    });
  });

  describe('toggleTimeoutCheck', () => {
    it('should set timeoutKeepAlive to true', () => {
      service.timeoutKeepAlive = false;
      service.toggleTimeoutCheck();
      expect(service.timeoutKeepAlive).toBeTrue();
    });
  });

  // ─── removeSelectedPatient / cleanupHeader ──────────────────────────────────

  describe('removeSelectedPatient', () => {
    it('should set selectedPatient to null', () => {
      service.selectedPatient = { Info: {} } as any;
      service.removeSelectedPatient();
      expect(service.selectedPatient).toBeNull();
    });
  });

  describe('cleanupHeader', () => {
    it('should call showFormHeader(false)', () => {
      const showSpy = spyOn(service, 'showFormHeader').and.callFake(() => {});
      service.cleanupHeader();
      expect(showSpy).toHaveBeenCalledWith(false);
    });
    it('should call patientService.clearPatient', () => {
      service.cleanupHeader();
      expect(patientSpy.clearPatient).toHaveBeenCalled();
    });
  });

  // ─── getAccess ──────────────────────────────────────────────────────────────

  describe('getAccess', () => {
    it('should return true when not expired and rdeAccess is true', () => {
      service.timeoutExpired = false;
      service.rdeAccess = true;
      expect(service.getAccess()).toBeTrue();
    });
    it('should return false when timeoutExpired is true', () => {
      service.timeoutExpired = true;
      service.rdeAccess = true;
      expect(service.getAccess()).toBeFalse();
    });
    it('should return false when rdeAccess is false', () => {
      service.timeoutExpired = false;
      service.rdeAccess = false;
      expect(service.getAccess()).toBeFalse();
    });
  });

  // ─── getFormStateParams / setFormStateParams ────────────────────────────────

  describe('getFormStateParams', () => {
    it('should return an Observable', () => {
      const result = service.getFormStateParams();
      expect(typeof result.subscribe).toBe('function');
    });
    it('should emit the current state params', () => {
      const params = { PatientOID: 5 } as RdeFormStateParameters;
      service.setFormStateParams(params);
      let emitted: RdeFormStateParameters;
      service.getFormStateParams().subscribe(v => emitted = v);
      expect(emitted).toBe(params);
    });
  });

  describe('setFormStateParams', () => {
    it('should call rdeFormStateParams$.next with the params', () => {
      const params = { PatientOID: 10 } as RdeFormStateParameters;
      service.setFormStateParams(params);
      let emitted: RdeFormStateParameters;
      service.getFormStateParams().subscribe(v => emitted = v);
      expect(emitted?.PatientOID).toBe(10);
    });
    it('should NOT call sessionStorage.setItem when storeParams is false (default)', () => {
      service.setFormStateParams({ PatientOID: 1 } as RdeFormStateParameters);
      expect(sessionSpy.setItem).not.toHaveBeenCalled();
    });
    it('should call sessionStorage.setItem when storeParams is true', () => {
      const params = { PatientOID: 1 } as RdeFormStateParameters;
      service.setFormStateParams(params, true);
      expect(sessionSpy.setItem).toHaveBeenCalledWith('RdeFormParams', params);
    });
  });

  // ─── getRDEFOrmMandatoryFields ──────────────────────────────────────────────

  describe('getRDEFOrmMandatoryFields', () => {
    it('should fetch from API when cache is empty (cache miss)', (done) => {
      const mockData = { Fields: [{ FieldName: 'Test' }] } as any;
      apiRdeSpy.getUserFormDefnRDEMandGet.and.returnValue(of(mockData));

      service.getRDEFOrmMandatoryFields(11).subscribe(result => {
        expect(result).toEqual(mockData);
        expect(apiRdeSpy.getUserFormDefnRDEMandGet).toHaveBeenCalledWith(11);
        done();
      });
    });
    it('should return cached value without API call (cache hit)', (done) => {
      const cached = { Fields: [] } as any;
      service['_rdeFormMandatoryObj'][11] = cached;

      service.getRDEFOrmMandatoryFields(11).subscribe(result => {
        expect(result).toBe(cached);
        expect(apiRdeSpy.getUserFormDefnRDEMandGet).not.toHaveBeenCalled();
        done();
      });
    });
    it('should populate the cache after API fetch', (done) => {
      const mockData = { Fields: [] } as any;
      apiRdeSpy.getUserFormDefnRDEMandGet.and.returnValue(of(mockData));

      service.getRDEFOrmMandatoryFields(40).subscribe(() => {
        expect(service['_rdeFormMandatoryObj'][40]).toBe(mockData);
        done();
      });
    });
  });

  // ─── getRDEFormTypeMandatoryFields ──────────────────────────────────────────

  describe('getRDEFormTypeMandatoryFields', () => {
    it('should return the cached data for a known functionCode', () => {
      const mockData = { Fields: [{ FieldName: 'F1' }] };
      const indexForRdedr = RDEFormTypeWithMandatory['RDEDR'];
      service['_rdeFormMandatoryObj'][indexForRdedr] = mockData;
      const result = service.getRDEFormTypeMandatoryFields('RDEDR');
      expect(result as any).toBe(mockData);
    });
    it('should return empty array for an unknown functionCode', () => {
      const result = service.getRDEFormTypeMandatoryFields('UNKNOWN_FUNC');
      expect(result).toEqual([]);
    });
    it('should return undefined (or falsy) for known code when cache is not populated', () => {
      // Cache not set yet for RDEDR
      const result = service.getRDEFormTypeMandatoryFields('RDEDR');
      expect(result).toBeFalsy();
    });
  });

  // ─── getDatabaseFields / unloadDatabaseField ────────────────────────────────

  describe('getDatabaseFields', () => {
    it('should delegate to apiRdeService.getUserFormDefnRDEFields with file number and work id', () => {
      const obs = of({ Fields: [] }) as any;
      apiRdeSpy.getUserFormDefnRDEFields.and.returnValue(obs);
      const result = service.getDatabaseFields(11, 77);
      expect(apiRdeSpy.getUserFormDefnRDEFields).toHaveBeenCalledWith(11, 77);
      expect(result).toBe(obs);
    });
    it('should not cache: each call hits the API', () => {
      service.getDatabaseFields(36, 1).subscribe();
      service.getDatabaseFields(36, 1).subscribe();
      expect(apiRdeSpy.getUserFormDefnRDEFields).toHaveBeenCalledTimes(2);
    });
  });

  describe('unloadDatabaseField', () => {
    it('should delegate to apiRdeService.userFormDefnRDEUnload and return its result', (done) => {
      apiRdeSpy.userFormDefnRDEUnload.and.returnValue(of(true) as any);
      service.unloadDatabaseField('RISK.FIELD', 12).subscribe(result => {
        expect(result).toBeTrue();
        expect(apiRdeSpy.userFormDefnRDEUnload).toHaveBeenCalledWith('RISK.FIELD', 12);
        done();
      });
    });
  });

  // ─── getRdeGrids ────────────────────────────────────────────────────────────

  describe('getRdeGrids', () => {
    it('should fetch and index grids by GridDDFieldLfn, skipping null rows and rows without a key', (done) => {
      const g1 = { GridDDFieldLfn: 'LFN1' };
      const g2 = { GridDDFieldLfn: 'LFN2' };
      apiRdeSpy.getUserFormDefnRDEGrids.and.returnValue(
        of({ Grids: [g1, null, { GridDDFieldLfn: '' }, {}, g2] }) as any
      );
      service.getRdeGrids(11).subscribe(result => {
        expect(apiRdeSpy.getUserFormDefnRDEGrids).toHaveBeenCalledWith(11);
        expect(Object.keys(result)).toEqual(['LFN1', 'LFN2']);
        expect(result['LFN1']).toBe(g1 as any);
        expect(result['LFN2']).toBe(g2 as any);
        done();
      });
    });
    it('should return an empty map when the response has no Grids', (done) => {
      apiRdeSpy.getUserFormDefnRDEGrids.and.returnValue(of({}) as any);
      service.getRdeGrids(36).subscribe(result => {
        expect(result).toEqual({});
        done();
      });
    });
    it('should return an empty map when the response is null', (done) => {
      apiRdeSpy.getUserFormDefnRDEGrids.and.returnValue(of(null) as any);
      service.getRdeGrids(40).subscribe(result => {
        expect(result).toEqual({});
        done();
      });
    });
    it('should cache per file number and serve the cached map without a second API call', () => {
      apiRdeSpy.getUserFormDefnRDEGrids.and.returnValue(of({ Grids: [{ GridDDFieldLfn: 'A' }] }) as any);
      let first: Record<string, unknown>;
      let second: Record<string, unknown>;
      service.getRdeGrids(11).subscribe(r => first = r);
      service.getRdeGrids(11).subscribe(r => second = r);
      expect(apiRdeSpy.getUserFormDefnRDEGrids).toHaveBeenCalledTimes(1);
      expect(first['A']).toBeTruthy();
      expect(second).toBe(first);
    });
    it('should keep separate caches per file number', () => {
      service.getRdeGrids(11).subscribe();
      service.getRdeGrids(36).subscribe();
      expect(apiRdeSpy.getUserFormDefnRDEGrids).toHaveBeenCalledTimes(2);
      expect(apiRdeSpy.getUserFormDefnRDEGrids).toHaveBeenCalledWith(36);
    });
  });

  // ─── employee lookups ───────────────────────────────────────────────────────

  describe('rdeEmployeeLookupByName', () => {
    it('should pass non-blank names through with eventDate undefined', () => {
      const obs = of({}) as any;
      employeeSpy.getEmployeeByName.and.returnValue(obs);
      const result = service.rdeEmployeeLookupByName(5, 'Smith', 'Jane');
      expect(employeeSpy.getEmployeeByName).toHaveBeenCalledWith(5, undefined, 'Smith', 'Jane');
      expect(result).toBe(obs);
    });
    it('should convert blank/whitespace names to undefined', () => {
      service.rdeEmployeeLookupByName(0, '   ', '');
      expect(employeeSpy.getEmployeeByName).toHaveBeenCalledWith(0, undefined, undefined, undefined);
    });
    it('should convert null/undefined names to undefined', () => {
      service.rdeEmployeeLookupByName(0, null, undefined);
      expect(employeeSpy.getEmployeeByName).toHaveBeenCalledWith(0, undefined, undefined, undefined);
    });
  });

  describe('rdeEmployeeLookupByNumber', () => {
    it('should pass a non-blank employee number through with eventDate undefined', () => {
      const obs = of({}) as any;
      employeeSpy.getEmployeeByNumber.and.returnValue(obs);
      const result = service.rdeEmployeeLookupByNumber(7, 'E123');
      expect(employeeSpy.getEmployeeByNumber).toHaveBeenCalledWith(7, 'E123', undefined);
      expect(result).toBe(obs);
    });
    it('should convert a blank employee number to undefined', () => {
      service.rdeEmployeeLookupByNumber(7, '  ');
      expect(employeeSpy.getEmployeeByNumber).toHaveBeenCalledWith(7, undefined, undefined);
    });
    it('should convert a null employee number to undefined', () => {
      service.rdeEmployeeLookupByNumber(7, null);
      expect(employeeSpy.getEmployeeByNumber).toHaveBeenCalledWith(7, undefined, undefined);
    });
  });

  // ─── updateEventParamFilter ─────────────────────────────────────────────────

  describe('updateEventParamFilter', () => {
    it('should emit the filter params on eventFilterParams', () => {
      const emissions: any[] = [];
      service.eventFilterParams.subscribe(v => { if (v) emissions.push(v); });

      service.updateEventParamFilter('fieldA', 'RiskMgmtIncParams', 'filterValue');

      expect(emissions.length).toBe(1);
      expect(emissions[0]).toEqual({
        fieldId: 'fieldA',
        filterName: 'RiskMgmtIncParams',
        filterParam: 'filterValue',
      });
    });
    it('should use empty string defaults when called without arguments', () => {
      const emissions: any[] = [];
      service.eventFilterParams.subscribe(v => { if (v) emissions.push(v); });

      service.updateEventParamFilter();

      expect(emissions[0]).toEqual({ fieldId: '', filterName: '', filterParam: '' });
    });
  });
});
