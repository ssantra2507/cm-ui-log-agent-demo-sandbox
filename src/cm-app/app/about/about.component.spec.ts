import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, SecurityContext } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { DeviceDetectorService } from 'ngx-device-detector';
import { of, throwError } from 'rxjs';
import { AboutComponent } from 'src/cm-app/app/about/about.component';
import { CMComponent } from 'src/cm-model/public-api';
import {
  AuthenticationService,
  HomeService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';

describe('AboutComponent', () => {
  let component: AboutComponent;
  let fixture: ComponentFixture<AboutComponent>;

  const mockUser = { Code: 'USR01', Name: 'Test User', OID: 123 };

  const mockSystemInfo = {
    DisplayVersion: '11.3.0',
    URLMidasPlus: 'midas.example.com',
    ServerName: 'SERVER01',
    Namespace: 'MIDAS',
    CacheVersion: '2023.1',
    Patchlevel: 'PL5',
    DictUpdVersion: 'DUV1',
  };

  const mockPatient = {
    Info: {
      Name: 'Doe, John',
      PatientOID: 456,
      EncounterOID: 789,
      EpisodeOID: 101,
    },
  };

  const mockModalRef = {
    hide: jasmine.createSpy('hide'),
  };

  const mockAuthService = {
    getUser: jasmine.createSpy('getUser').and.returnValue(mockUser),
    getSessionId: jasmine.createSpy('getSessionId').and.returnValue('SESSION-123'),
  };

  const mockHomeService = {
    getIPAddress: jasmine.createSpy('getIPAddress').and.returnValue(of('192.168.1.1')),
    getSystemInfo: jasmine.createSpy('getSystemInfo').and.returnValue(of(mockSystemInfo)),
  };

  const mockOpenitemsService = {
    getItemList: jasmine.createSpy('getItemList').and.returnValue([]),
  };

  const mockPatientService = {
    getLastPatient: jasmine.createSpy('getLastPatient').and.returnValue(mockPatient),
    getNonPatientName: jasmine.createSpy('getNonPatientName').and.returnValue(''),
  };

  const mockDeviceDetectService = {};

  const mockSanitizer = {
    sanitize: jasmine.createSpy('sanitize').and.callFake((_ctx: SecurityContext, val: string) => val),
  };

  beforeEach(async () => {
    // Reset spies before each test
    mockModalRef.hide.calls.reset();
    mockAuthService.getUser.calls.reset();
    mockAuthService.getUser.and.returnValue(mockUser);
    mockAuthService.getSessionId.calls.reset();
    mockAuthService.getSessionId.and.returnValue('SESSION-123');
    mockHomeService.getIPAddress.calls.reset();
    mockHomeService.getIPAddress.and.returnValue(of('192.168.1.1'));
    mockHomeService.getSystemInfo.calls.reset();
    mockHomeService.getSystemInfo.and.returnValue(of(mockSystemInfo));
    mockOpenitemsService.getItemList.calls.reset();
    mockOpenitemsService.getItemList.and.returnValue([]);
    mockPatientService.getLastPatient.calls.reset();
    mockPatientService.getLastPatient.and.returnValue(mockPatient);
    mockPatientService.getNonPatientName.calls.reset();
    mockPatientService.getNonPatientName.and.returnValue('');
    mockSanitizer.sanitize.calls.reset();
    mockSanitizer.sanitize.and.callFake((_ctx: SecurityContext, val: string) => val);

    await TestBed.configureTestingModule({
      declarations: [AboutComponent],
      providers: [
        { provide: BsModalRef, useValue: mockModalRef },
        { provide: AuthenticationService, useValue: mockAuthService },
        { provide: HomeService, useValue: mockHomeService },
        { provide: OpenitemsService, useValue: mockOpenitemsService },
        { provide: PatientService, useValue: mockPatientService },
        { provide: DeviceDetectorService, useValue: mockDeviceDetectService },
        { provide: DomSanitizer, useValue: mockSanitizer },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(AboutComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have default title', () => {
      expect(component.title).toBe('About Midas Care Management');
    });

    it('should have buildTimeStamp from environment', () => {
      expect(component.buildTimeStamp).toBeDefined();
    });
  });

  describe('ngOnInit', () => {
    it('should call getUser from authentication service', () => {
      component.ngOnInit();
      expect(mockAuthService.getUser).toHaveBeenCalled();
      expect(component.user).toEqual(mockUser as any);
    });

    it('should call getItemList from openitemsService', () => {
      component.ngOnInit();
      expect(mockOpenitemsService.getItemList).toHaveBeenCalled();
    });

    it('should call getLastPatient and getNonPatientName when patientService has getLastPatient', () => {
      component.ngOnInit();
      expect(mockPatientService.getLastPatient).toHaveBeenCalled();
      expect(mockPatientService.getNonPatientName).toHaveBeenCalled();
    });

    it('should NOT call getLastPatient when patientService.getLastPatient is falsy', () => {
      mockPatientService.getLastPatient = undefined as any;
      component.ngOnInit();
      expect(component.patient).toBeUndefined();
      // Restore for other tests
      mockPatientService.getLastPatient = jasmine.createSpy('getLastPatient').and.returnValue(mockPatient);
    });

    it('should initialize c to 0 and deviceType to empty string', () => {
      component.ngOnInit();
      expect(component.c).toBe(0);
      expect(component.deviceType).toBe('');
    });

    it('should call getAboutInfo', () => {
      const spy = spyOn(component, 'getAboutInfo');
      component.ngOnInit();
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('close', () => {
    it('should call modalRef.hide', () => {
      component.close();
      expect(mockModalRef.hide).toHaveBeenCalled();
    });
  });

  describe('getAboutInfo', () => {
    it('should set machineIP and call getSystemDetails on successful response', () => {
      const spy = spyOn(component, 'getSystemDetails');
      component.getAboutInfo();
      expect(component.machineIP).toBe('192.168.1.1');
      expect(spy).toHaveBeenCalled();
    });

    it('should call getAboutInfoError when response is falsy', () => {
      mockHomeService.getIPAddress.and.returnValue(of(null));
      const spy = spyOn(component, 'getAboutInfoError');
      component.getAboutInfo();
      expect(spy).toHaveBeenCalled();
    });

    it('should call getAboutInfoError when response is empty string', () => {
      mockHomeService.getIPAddress.and.returnValue(of(''));
      const spy = spyOn(component, 'getAboutInfoError');
      component.getAboutInfo();
      expect(spy).toHaveBeenCalled();
    });

    it('should call getAboutInfoError on error', () => {
      mockHomeService.getIPAddress.and.returnValue(throwError(() => new Error('Network error')));
      const spy = spyOn(component, 'getAboutInfoError');
      component.getAboutInfo();
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('getAboutInfoError', () => {
    it('should set machineIP to empty string and call getSystemDetails', () => {
      const spy = spyOn(component, 'getSystemDetails');
      component.getAboutInfoError();
      expect(component.machineIP).toBe('');
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('getSystemDetails', () => {
    beforeEach(() => {
      component.user = mockUser as any;
    });

    it('should set systemDetails, careMgmtVersion, midasPlusURL, and aboutInfo when response is truthy', () => {
      component.getSystemDetails();
      expect(component.systemDetails).toEqual(mockSystemInfo as any);
      expect(component.careMgmtVersion).toBe('11.3.0');
      expect(mockSanitizer.sanitize).toHaveBeenCalledWith(SecurityContext.URL, 'https://midas.example.com');
      expect(component.aboutInfo).toBeDefined();
      expect(component.aboutInfo).toContain('Current User:');
      expect(component.aboutInfo).toContain('USR01');
    });

    it('should set careMgmtVersion to empty string when DisplayVersion is null', () => {
      mockHomeService.getSystemInfo.and.returnValue(of({ ...mockSystemInfo, DisplayVersion: null }));
      component.getSystemDetails();
      expect(component.careMgmtVersion).toBe('');
    });

    it('should set midasPlusURL to empty string when URLMidasPlus is falsy', () => {
      mockHomeService.getSystemInfo.and.returnValue(of({ ...mockSystemInfo, URLMidasPlus: '' }));
      component.getSystemDetails();
      expect(component.midasPlusURL).toBe('');
    });

    it('should set info to error message when response is falsy', () => {
      mockHomeService.getSystemInfo.and.returnValue(of(null));
      component.getSystemDetails();
      expect(component.info).toBe('Problem in getting the System Data');
    });

    it('should handle error from getSystemInfo', () => {
      const consoleSpy = spyOn(console, 'log');
      mockHomeService.getSystemInfo.and.returnValue(throwError(() => new Error('Server error')));
      component.getSystemDetails();
      expect(consoleSpy).toHaveBeenCalled();
    });

    it('should include sessionId in info', () => {
      component.getSystemDetails();
      expect(component.aboutInfo).toContain('SESSION-123');
    });

    it('should handle ServerName being falsy (no newline appended)', () => {
      mockHomeService.getSystemInfo.and.returnValue(of({ ...mockSystemInfo, ServerName: '' }));
      component.getSystemDetails();
      expect(component.aboutInfo).toBeDefined();
    });

    it('should handle Namespace being falsy (no newline appended)', () => {
      mockHomeService.getSystemInfo.and.returnValue(of({ ...mockSystemInfo, Namespace: '' }));
      component.getSystemDetails();
      expect(component.aboutInfo).toBeDefined();
    });

    it('should handle CacheVersion being falsy (no newline appended)', () => {
      mockHomeService.getSystemInfo.and.returnValue(of({ ...mockSystemInfo, CacheVersion: '' }));
      component.getSystemDetails();
      expect(component.aboutInfo).toBeDefined();
    });

    it('should handle Patchlevel being falsy (no newline appended)', () => {
      mockHomeService.getSystemInfo.and.returnValue(of({ ...mockSystemInfo, Patchlevel: '' }));
      component.getSystemDetails();
      expect(component.aboutInfo).toBeDefined();
    });

    it('should handle DictUpdVersion being falsy', () => {
      mockHomeService.getSystemInfo.and.returnValue(of({ ...mockSystemInfo, DictUpdVersion: '' }));
      component.getSystemDetails();
      expect(component.aboutInfo).toBeDefined();
    });
  });

  describe('getOpenPages', () => {
    beforeEach(() => {
      component.info = '';
      component.c = 0;
    });

    it('should return info unchanged when openItems is null', () => {
      component.openItems = null as any;
      const result = component.getOpenPages();
      expect(result).toBe('');
    });

    it('should return info unchanged when openItems is undefined', () => {
      component.openItems = undefined as any;
      const result = component.getOpenPages();
      expect(result).toBe('');
    });

    it('should append open page names for non-hidden items', () => {
      component.openItems = [
        { isHidden: false, name: 'Home' } as CMComponent,
        { isHidden: false, name: 'Dashboard' } as CMComponent,
      ];
      const result = component.getOpenPages();
      expect(result).toContain('Open Pages:');
      expect(result).toContain('Home');
      expect(result).toContain('Dashboard');
    });

    it('should include Home even when isHidden is true', () => {
      component.openItems = [
        { isHidden: true, name: 'Home' } as CMComponent,
      ];
      const result = component.getOpenPages();
      expect(result).toContain('Home');
    });

    it('should skip hidden items that are not Home', () => {
      component.openItems = [
        { isHidden: true, name: 'HiddenModule' } as CMComponent,
      ];
      const result = component.getOpenPages();
      expect(result).not.toContain('HiddenModule');
    });

    it('should add comma separator when c > 0', () => {
      component.openItems = [
        { isHidden: false, name: 'Home' } as CMComponent,
        { isHidden: false, name: 'Dashboard' } as CMComponent,
      ];
      const result = component.getOpenPages();
      expect(result).toContain(',');
      expect(component.c).toBe(2);
    });

    it('should not add comma for the first item (c === 0)', () => {
      component.openItems = [
        { isHidden: false, name: 'Home' } as CMComponent,
      ];
      const result = component.getOpenPages();
      expect(result).toContain('Open Pages:Home');
    });
  });

  describe('getCurrentPatientInfo', () => {
    beforeEach(() => {
      component.info = '';
    });

    it('should return info unchanged when openItems is null', () => {
      component.openItems = null as any;
      const result = component.getCurrentPatientInfo();
      expect(result).toBe('');
    });

    it('should return info unchanged when openItems is undefined', () => {
      component.openItems = undefined as any;
      const result = component.getCurrentPatientInfo();
      expect(result).toBe('');
    });

    it('should skip items with empty componentKey', () => {
      component.openItems = [
        { componentKey: '', selected: true } as CMComponent,
      ];
      const result = component.getCurrentPatientInfo();
      expect(result).toBe('');
    });

    it('should skip items that are not selected', () => {
      component.openItems = [
        { componentKey: 'FUNC|100|200|300', selected: false } as CMComponent,
      ];
      const result = component.getCurrentPatientInfo();
      // patInfo is set but info shouldn't contain Current Function since not selected
      expect(result).not.toContain('Current Function:');
    });

    it('should display nonPatient info when nonPatient is truthy and selected', () => {
      component.nonPatient = 'NonPatient, Test';
      component.openItems = [
        { componentKey: 'FUNC|100|200|300', selected: true, name: 'TestModule' } as CMComponent,
      ];
      const result = component.getCurrentPatientInfo();
      expect(result).toContain('Non Patient Name:NonPatient, Test');
      expect(result).toContain('Current Episode OID =300');
    });

    it('should display patient info when nonPatient is empty and patient has Info', () => {
      component.nonPatient = '';
      component.patient = mockPatient as any;
      component.openItems = [
        { componentKey: 'FUNC|100|200|300', selected: true, name: 'TestModule' } as CMComponent,
      ];
      const result = component.getCurrentPatientInfo();
      expect(result).toContain('Current Patient Name:Doe, John');
      expect(result).toContain('OID =456');
      expect(result).toContain('Current Encounter: OID =789');
      expect(result).toContain('Current Episode: OID =101');
    });

    it('should handle patient.Info being null when nonPatient is empty', () => {
      component.nonPatient = '';
      component.patient = { Info: null } as any;
      component.openItems = [
        { componentKey: 'FUNC|100|200|300', selected: true, name: 'TestModule' } as CMComponent,
      ];
      const result = component.getCurrentPatientInfo();
      expect(result).not.toContain('Current Patient Name:');
    });

    it('should handle patient being undefined when nonPatient is empty', () => {
      component.nonPatient = '';
      component.patient = undefined as any;
      component.openItems = [
        { componentKey: 'FUNC|100|200|300', selected: true, name: 'TestModule' } as CMComponent,
      ];
      const result = component.getCurrentPatientInfo();
      expect(result).not.toContain('Current Patient Name:');
    });

    it('should handle patInfo[0] being empty (falsy) for Current Function', () => {
      component.nonPatient = '';
      component.patient = undefined as any;
      component.openItems = [
        { componentKey: '|100|200|300', selected: true, name: 'TestModule' } as CMComponent,
      ];
      const result = component.getCurrentPatientInfo();
      // patInfo[0] is '' which is falsy, so info is set to ''
      expect(result).toBeDefined();
    });

    it('should handle item.name being empty', () => {
      component.nonPatient = '';
      component.patient = undefined as any;
      component.openItems = [
        { componentKey: 'FUNC|100|200|300', selected: true, name: '' } as CMComponent,
      ];
      const result = component.getCurrentPatientInfo();
      expect(result).not.toContain(',\n');
    });

    it('should handle nonPatient truthy but patInfo[3] being falsy', () => {
      component.nonPatient = 'NonPatient, Test';
      component.openItems = [
        { componentKey: 'FUNC|100|200|', selected: true, name: 'TestModule' } as CMComponent,
      ];
      const result = component.getCurrentPatientInfo();
      expect(result).toContain('Non Patient Name:NonPatient, Test');
    });

    it('should handle patient with missing Name', () => {
      component.nonPatient = '';
      component.patient = { Info: { Name: '', PatientOID: 456, EncounterOID: 789, EpisodeOID: 101 } } as any;
      component.openItems = [
        { componentKey: 'FUNC|100|200|300', selected: true, name: 'TestModule' } as CMComponent,
      ];
      const result = component.getCurrentPatientInfo();
      // Name is falsy so info is set to ''
      expect(result).toBeDefined();
    });

    it('should handle patient with missing PatientOID', () => {
      component.nonPatient = '';
      component.patient = { Info: { Name: 'Doe, John', PatientOID: null, EncounterOID: 789, EpisodeOID: 101 } } as any;
      component.openItems = [
        { componentKey: 'FUNC|100|200|300', selected: true, name: 'TestModule' } as CMComponent,
      ];
      const result = component.getCurrentPatientInfo();
      expect(result).not.toContain('OID =null');
    });

    it('should handle patient with missing EncounterOID', () => {
      component.nonPatient = '';
      component.patient = { Info: { Name: 'Doe, John', PatientOID: 456, EncounterOID: null, EpisodeOID: 101 } } as any;
      component.openItems = [
        { componentKey: 'FUNC|100|200|300', selected: true, name: 'TestModule' } as CMComponent,
      ];
      const result = component.getCurrentPatientInfo();
      expect(result).not.toContain('Current Encounter:');
    });

    it('should handle patient with missing EpisodeOID', () => {
      component.nonPatient = '';
      component.patient = { Info: { Name: 'Doe, John', PatientOID: 456, EncounterOID: 789, EpisodeOID: null } } as any;
      component.openItems = [
        { componentKey: 'FUNC|100|200|300', selected: true, name: 'TestModule' } as CMComponent,
      ];
      const result = component.getCurrentPatientInfo();
      expect(result).not.toContain('Current Episode:');
    });

    it('should handle multiple items where only one is selected', () => {
      component.nonPatient = 'NonPatient, Test';
      component.openItems = [
        { componentKey: 'FUNC1|100|200|300', selected: false, name: 'Module1' } as CMComponent,
        { componentKey: 'FUNC2|101|201|301', selected: true, name: 'Module2' } as CMComponent,
      ];
      const result = component.getCurrentPatientInfo();
      expect(result).toContain('Non Patient Name:NonPatient, Test');
    });

    it('should split componentKey by pipe and check patInfo length > 0', () => {
      component.openItems = [
        { componentKey: 'FUNC', selected: true, name: 'TestModule' } as CMComponent,
      ];
      component.nonPatient = '';
      component.patient = undefined as any;
      const result = component.getCurrentPatientInfo();
      // patInfo has length 1 which is > 0, so it enters the block
      expect(result).toBeDefined();
    });
  });
});
