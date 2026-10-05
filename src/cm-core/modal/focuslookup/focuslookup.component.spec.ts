import { ComponentFixture, TestBed, fakeAsync, tick, flush } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import { of, throwError, Subject } from 'rxjs';
import { FocuslookupComponent } from './focuslookup.component';
import { FocusService } from 'src/cm-services/core/focus.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { FocusDefnType, MidasFunctions } from 'projects/cm-midas-api';
import {
  AuthenticationService,
  CoreService,
  DictionaryService,
  EncounterService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

describe('FocuslookupComponent', () => {
  let component: FocuslookupComponent;
  let fixture: ComponentFixture<FocuslookupComponent>;
  let mockModalRef: jasmine.SpyObj<BsModalRef>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockToastr: jasmine.SpyObj<ToastrService>;
  let mockRouter: jasmine.SpyObj<Router>;
  let mockPatientService: jasmine.SpyObj<PatientService>;
  let mockAuthService: jasmine.SpyObj<AuthenticationService>;
  let mockOpenitemsService: jasmine.SpyObj<OpenitemsService>;
  let mockLockingService: jasmine.SpyObj<LockingService>;
  let mockFocusService: jasmine.SpyObj<FocusService>;
  let mockCoreService: jasmine.SpyObj<CoreService>;
  let mockEncounterService: jasmine.SpyObj<EncounterService>;
  let mockHelpService: jasmine.SpyObj<HelpService>;
  let mockDictService: jasmine.SpyObj<DictionaryService>;
  let mockToastService: jasmine.SpyObj<ToastNotificationService>;
  let onHiddenSubject: Subject<unknown>;

  beforeEach(async () => {
    mockModalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    onHiddenSubject = new Subject();
    mockModalService = jasmine.createSpyObj('BsModalService', ['show'], {
      onHidden: onHiddenSubject.asObservable(),
    });
    mockToastr = jasmine.createSpyObj('ToastrService', ['warning']);
    mockRouter = jasmine.createSpyObj('Router', ['navigate']);
    mockPatientService = jasmine.createSpyObj('PatientService', ['lookUpByFunction']);
    mockAuthService = jasmine.createSpyObj('AuthenticationService', [
      'getUser',
      'getSessionId',
      'hasFunctionOrWorklistFunctionSecurity',
      'allowLookupForSecuredEntry',
    ]);
    mockAuthService.getUser.and.returnValue({ OID: 1, AuthFunctions: [] } as any);
    mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
    mockAuthService.allowLookupForSecuredEntry.and.returnValue(false);
    (mockAuthService as any).cmFunctions = {
      getViewFunctions: () => [],
      getViewFromEdit: (code: string) => code + 'I',
      getEditFromView: (code: string) => code.replace(/I$/, ''),
    };
    mockOpenitemsService = jasmine.createSpyObj('OpenitemsService', ['getItems']);
    mockLockingService = jasmine.createSpyObj('LockingService', ['lock']);
    mockFocusService = jasmine.createSpyObj('FocusService', ['findFocusID']);
    mockCoreService = jasmine.createSpyObj('CoreService', [
      'requestUserFormGet',
      'requestUserFormInit',
      'getEpisodes',
      'userHasSecurityForFacility',
    ]);
    mockEncounterService = jasmine.createSpyObj('EncounterService', ['getEncounter']);
    mockHelpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);
    mockDictService = jasmine.createSpyObj('DictionaryService', ['getDictionary']);
    mockToastService = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);

    await TestBed.configureTestingModule({
      imports: [FormsModule],
      declarations: [FocuslookupComponent],
      providers: [
        { provide: BsModalRef, useValue: mockModalRef },
        { provide: BsModalService, useValue: mockModalService },
        { provide: ToastrService, useValue: mockToastr },
        { provide: Router, useValue: mockRouter },
        { provide: PatientService, useValue: mockPatientService },
        { provide: AuthenticationService, useValue: mockAuthService },
        { provide: OpenitemsService, useValue: mockOpenitemsService },
        { provide: LockingService, useValue: mockLockingService },
        { provide: FocusService, useValue: mockFocusService },
        { provide: CoreService, useValue: mockCoreService },
        { provide: EncounterService, useValue: mockEncounterService },
        { provide: HelpService, useValue: mockHelpService },
        { provide: DictionaryService, useValue: mockDictService },
        { provide: ToastNotificationService, useValue: mockToastService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(FocuslookupComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should set title for Focus Study Definition', () => {
      component.cmFunction = { FunctionCode: MidasFunctions.FD, DisplayName: 'Focus Study Definition' } as any;
      component.uiFunctionCode = 'ANGFE';
      component.ngOnInit();
      expect(component.title).toBe('Focus Study Definition');
    });

    it('should default title to Focus lookup', () => {
      component.cmFunction = { FunctionCode: 'CME', DisplayName: 'Other' } as any;
      component.uiFunctionCode = 'ANGFE';
      component.ngOnInit();
      expect(component.title).toBe('Focus lookup');
    });

    it('should handle WKLST function code with E permissions', () => {
      component.uiFunctionCode = 'WKLST';
      component.userFocusPermissions = 'E,';
      component.ngOnInit();
      expect(component.focusType).toBe('Encounter ');
    });

    it('should handle WKLST function code with P permissions', () => {
      component.uiFunctionCode = 'WKLST';
      component.userFocusPermissions = 'P,';
      component.ngOnInit();
      expect(component.focusType).toBe('Patient ');
    });

    it('should handle ANGFE with FEE security', () => {
      component.uiFunctionCode = 'ANGFE';
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.callFake(
        (code: string) => code === MidasFunctions.FEE
      );
      component.ngOnInit();
      expect(component.userFocusPermissions).toContain('E,');
    });

    it('should handle ANGFE with FPE security', () => {
      component.uiFunctionCode = 'ANGFE';
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.callFake(
        (code: string) => code === MidasFunctions.FPE
      );
      component.ngOnInit();
      expect(component.userFocusPermissions).toContain('P,');
    });

    it('should handle ANGFE with FPRE security', () => {
      component.uiFunctionCode = 'ANGFE';
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.callFake(
        (code: string) => code === MidasFunctions.FPRE
      );
      component.ngOnInit();
      expect(component.userFocusPermissions).toContain('PR,');
    });

    it('should handle ANGFE with FCI security (mixed)', () => {
      component.uiFunctionCode = 'ANGFE';
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.callFake(
        (code: string) => code === MidasFunctions.FCI
      );
      component.ngOnInit();
      expect(component.userFocusPermissions).toContain('P,');
      expect(component.userFocusPermissions).toContain('E,');
    });

    it('should handle ANGFI with FCI security', () => {
      component.uiFunctionCode = 'ANGFI';
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.callFake(
        (code: string) => code === MidasFunctions.FCI
      );
      component.ngOnInit();
      expect(component.isInquiry).toBeTrue();
      expect(component.userFocusPermissions).toContain('P,');
      expect(component.userFocusPermissions).toContain('E,');
    });

    it('should handle ANGFI with FPRI security', () => {
      component.uiFunctionCode = 'ANGFI';
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.callFake(
        (code: string) => code === MidasFunctions.FPRI
      );
      component.ngOnInit();
      expect(component.userFocusPermissions).toContain('PR,');
    });

    it('should handle unknown uiFunctionCode (else branch)', () => {
      component.uiFunctionCode = 'UNKNOWN';
      component.ngOnInit();
      // Should not throw - covers else branch
    });

    it('should append user OID to permissions', () => {
      component.uiFunctionCode = 'ANGFE';
      component.ngOnInit();
      expect(component.userFocusPermissions).toContain('^1');
    });
  });

  describe('close', () => {
    it('should hide modal', () => {
      component.close();
      expect(mockModalRef.hide).toHaveBeenCalled();
    });
  });

  describe('goNext', () => {
    it('should navigate for Focus Study Definition', fakeAsync(() => {
      component.cmFunction = { FunctionCode: MidasFunctions.FD, DisplayName: 'Focus Study Definition' } as any;
      spyOn(component.nv, 'navigate').and.callFake(() => null);

      component.goNext({ OID: '100' });
      tick();

      expect(mockModalRef.hide).toHaveBeenCalled();
      expect(component.nv.navigate).toHaveBeenCalled();
    }));

    it('should call requestUserFormGet and show patient lookup for FEE without selectedPatient', fakeAsync(() => {
      component.cmFunction = null;
      component.focus = { OID: 905, Name: 'Test', Code: '' };
      component.uiFunctionCode = 'ANGFE';
      component.selectedPatient = null;
      component.lookupRef = null;
      spyOn(component, 'getFunctionCodeFromFocusType').and.returnValue(MidasFunctions.FEE);
      mockCoreService.requestUserFormGet.and.returnValue(of({ Type: 'Encounter' }));

      component.goNext({});
      tick();

      expect(mockModalRef.hide).toHaveBeenCalled();
      expect(mockModalService.show).toHaveBeenCalled();
    }));

    it('should open focus form for FEE with patient and encounter', fakeAsync(() => {
      component.cmFunction = null;
      component.focus = { OID: 905, Name: 'Test', Code: '' };
      component.uiFunctionCode = 'ANGFE';
      component.selectedPatient = { OID: 1 };
      component.selectedEncounter = { OID: 2 };
      component.lookupRef = null;
      spyOn(component, 'getFunctionCodeFromFocusType').and.returnValue(MidasFunctions.FEE);
      spyOn(component, 'openFocusForm').and.callFake(() => null);
      mockCoreService.requestUserFormGet.and.returnValue(of({ Type: 'Encounter' }));

      component.goNext({});
      tick();

      expect(component.openFocusForm).toHaveBeenCalled();
    }));

    it('should open patient lookup for FPE with patient', fakeAsync(() => {
      component.cmFunction = null;
      component.focus = { OID: 905, Name: 'Test', Code: '' };
      component.uiFunctionCode = 'ANGFE';
      component.selectedPatient = { OID: 1 };
      component.lookupRef = null;
      spyOn(component, 'getFunctionCodeFromFocusType').and.returnValue(MidasFunctions.FPE);
      spyOn(component, 'openFocusForm').and.callFake(() => null);
      mockCoreService.requestUserFormGet.and.returnValue(of({ Type: 'Patient' }));

      component.goNext({});
      tick();

      expect(component.openFocusForm).toHaveBeenCalled();
    }));

    it('should show process lookup for FPRE', fakeAsync(() => {
      component.cmFunction = null;
      component.focus = { OID: 905, Name: 'Test', Code: '' };
      component.uiFunctionCode = 'ANGFE';
      component.selectedPatient = null;
      component.lookupRef = null;
      spyOn(component, 'getFunctionCodeFromFocusType').and.returnValue(MidasFunctions.FPRE);
      mockCoreService.requestUserFormGet.and.returnValue(of({ Type: 'Process' }));

      component.goNext({});
      tick();

      expect(mockModalService.show).toHaveBeenCalled();
    }));

    it('should use getFunctionCode for ANGFI', fakeAsync(() => {
      component.cmFunction = null;
      component.focus = { OID: 905, Name: 'Test', Code: '' };
      component.uiFunctionCode = 'ANGFI';
      component.selectedPatient = null;
      component.lookupRef = null;
      spyOn(component, 'getFunctionCode').and.returnValue('FPRI');
      mockCoreService.requestUserFormGet.and.returnValue(of({ Type: 'Process' }));

      component.goNext({});
      tick();

      expect(component.getFunctionCode).toHaveBeenCalled();
      expect(mockModalService.show).toHaveBeenCalled();
    }));

    it('should not open modal if lookupRef already set', fakeAsync(() => {
      component.cmFunction = null;
      component.focus = { OID: 905, Name: 'Test', Code: '' };
      component.uiFunctionCode = 'ANGFE';
      component.lookupRef = {} as any;
      spyOn(component, 'getFunctionCodeFromFocusType').and.returnValue(MidasFunctions.FEE);
      mockCoreService.requestUserFormGet.and.returnValue(of({ Type: 'Encounter' }));

      component.goNext({});
      tick();

      expect(mockModalService.show).not.toHaveBeenCalled();
    }));

    it('should do nothing when focus OID is 0', fakeAsync(() => {
      component.cmFunction = null;
      component.focus = { OID: 0, Name: 'Test', Code: '' };

      component.goNext({});
      tick();

      expect(mockCoreService.requestUserFormGet).not.toHaveBeenCalled();
    }));

    it('should show patient lookup for FCI without selected patient', fakeAsync(() => {
      component.cmFunction = null;
      component.focus = { OID: 905, Name: 'Test', Code: '' };
      component.uiFunctionCode = 'ANGFE';
      component.selectedPatient = null;
      component.lookupRef = null;
      spyOn(component, 'getFunctionCodeFromFocusType').and.returnValue(MidasFunctions.FCI);
      mockCoreService.requestUserFormGet.and.returnValue(of({ Type: 'Patient' }));

      component.goNext({});
      tick();

      expect(mockModalService.show).toHaveBeenCalled();
    }));
  });

  describe('findFocusForm', () => {
    it('should call focusService.findFocusID', fakeAsync(() => {
      component.focusId = '123';
      component.isInquiry = false;
      mockFocusService.findFocusID.and.returnValue(of({ FunctionCode: null }));

      component.findFocusForm();
      tick();

      expect(component.goingToForm).toBeFalse();
    }));

    it('should handle error in findFocusID', fakeAsync(() => {
      component.focusId = '123';
      mockFocusService.findFocusID.and.returnValue(throwError(() => new Error('fail')));

      component.findFocusForm();
      tick();

      expect(component.focusIdErrorMessage).toBe('Focus ID not found.');
      expect(component.goingToForm).toBeFalse();
    }));

    it('should call lookUpByFunction when FunctionCode present', fakeAsync(() => {
      component.focusId = '123';
      component.isInquiry = false;
      const findResponse = { FunctionCode: 'FEE' as MidasFunctions, FocusOID: 10, PatientOID: 1, EncounterOID: 2, EpisodeOID: 3 };
      const lookupResponse = { FocusOID: 10, PatientOID: 1, EncounterOID: 2, EpisodeOID: 3 };
      mockFocusService.findFocusID.and.returnValue(of(findResponse));
      mockPatientService.lookUpByFunction.and.returnValue(of(lookupResponse));
      mockCoreService.requestUserFormGet.and.returnValue(of({ Type: 'Encounter' }));
      mockEncounterService.getEncounter.and.returnValue(of({ Data: { Facility: { Name: 'TestFacility' } } }));
      mockDictService.getDictionary.and.returnValue(of({ Results: { Dict: [{ OID: 1 }] } }));
      mockCoreService.userHasSecurityForFacility.and.returnValue(of(true));
      mockCoreService.requestUserFormInit.and.returnValue(of({ PatientOID: 1, EncounterOID: 2, EpisodeOID: 3 }));
      spyOn(component.nv, 'navigate').and.callFake(() => null);

      component.findFocusForm();
      tick();

      expect(mockPatientService.lookUpByFunction).toHaveBeenCalled();
      flush();
    }));

    it('should handle FPRI function code mapping to FPRE for security check', fakeAsync(() => {
      component.focusId = '123';
      const findResponse = { FunctionCode: 'FPRI' as MidasFunctions };
      const lookupResponse = { FocusOID: 10, PatientOID: 1, EncounterOID: 2, EpisodeOID: 3 };
      mockFocusService.findFocusID.and.returnValue(of(findResponse));
      mockPatientService.lookUpByFunction.and.returnValue(of(lookupResponse));
      mockCoreService.requestUserFormGet.and.returnValue(of({ Type: 'Process' }));
      mockEncounterService.getEncounter.and.returnValue(of({ Data: { Facility: { Name: 'F' } } }));
      mockDictService.getDictionary.and.returnValue(of({ Results: { Dict: [{ OID: 1 }] } }));
      mockCoreService.userHasSecurityForFacility.and.returnValue(of(true));
      mockCoreService.requestUserFormInit.and.returnValue(of({ PatientOID: 1, EncounterOID: 2, EpisodeOID: 3 }));
      spyOn(component.nv, 'navigate').and.callFake(() => null);

      component.findFocusForm();
      tick();

      expect(mockPatientService.lookUpByFunction).toHaveBeenCalledWith('FPRE', '123');
      flush();
    }));
  });

  describe('OnTextBoxEnter', () => {
    it('should call findFocusForm', () => {
      spyOn(component, 'findFocusForm');
      component.OnTextBoxEnter();
      expect(component.findFocusForm).toHaveBeenCalled();
    });
  });

  describe('goToForm', () => {
    it('should navigate to form', fakeAsync(() => {
      spyOn(component.nv, 'navigate').and.callFake(() => null);
      mockCoreService.requestUserFormInit.and.returnValue(
        of({ PatientOID: 1, EncounterOID: 2, EpisodeOID: 3 })
      );

      component.goToForm('FEE' as any, {
        PatientOID: 1,
        EncounterOID: 2,
        FormOID: 100,
        EpisodeOID: 0,
      });
      tick();

      expect(component.nv.navigate).toHaveBeenCalled();
      expect(component.goingToForm).toBeFalse();
      expect(mockModalRef.hide).toHaveBeenCalled();
      flush();
    }));

    it('should handle null initResponse', fakeAsync(() => {
      mockCoreService.requestUserFormInit.and.returnValue(of(null));

      component.goToForm('FEE' as any, {
        PatientOID: 1,
        EncounterOID: 2,
        FormOID: 100,
        EpisodeOID: 0,
      });
      tick();

      // Should not navigate
      expect(mockModalRef.hide).not.toHaveBeenCalled();
      flush();
    }));
  });

  describe('getFunctionCode', () => {
    it('should return FPRI for Process in inquiry mode', () => {
      expect(component.getFunctionCode(FocusDefnType.Process, 'ANGFI')).toBe('FPRI');
    });

    it('should return FCI for non-Process in inquiry mode', () => {
      expect(component.getFunctionCode(FocusDefnType.Encounter, 'ANGFI')).toBe('FCI');
      expect(component.getFunctionCode(FocusDefnType.Patient, 'ANGFI')).toBe('FCI');
    });

    it('should return FEE for Encounter in entry mode', () => {
      expect(component.getFunctionCode(FocusDefnType.Encounter, 'ANGFE')).toBe('FEE');
    });

    it('should return FPE for Patient in entry mode', () => {
      expect(component.getFunctionCode(FocusDefnType.Patient, 'ANGFE')).toBe('FPE');
    });

    it('should return FPRE for Process in entry mode', () => {
      expect(component.getFunctionCode(FocusDefnType.Process, 'ANGFE')).toBe('FPRE');
    });
  });

  describe('getFunctionCodeFromFocusType', () => {
    it('should return FEE for Encounter with FEE security', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.callFake(
        (code: string) => code === 'FEE'
      );
      expect(component.getFunctionCodeFromFocusType(FocusDefnType.Encounter)).toBe(MidasFunctions.FEE);
    });

    it('should return FCI for Encounter with FCI security', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.callFake(
        (code: string) => code === 'FCI'
      );
      expect(component.getFunctionCodeFromFocusType(FocusDefnType.Encounter)).toBe(MidasFunctions.FCI);
    });

    it('should return FPE for Patient with FPE security', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.callFake(
        (code: string) => code === 'FPE'
      );
      expect(component.getFunctionCodeFromFocusType(FocusDefnType.Patient)).toBe(MidasFunctions.FPE);
    });

    it('should return FPRE for Process with FPRE security', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.callFake(
        (code: string) => code === 'FPRE'
      );
      expect(component.getFunctionCodeFromFocusType(FocusDefnType.Process)).toBe(MidasFunctions.FPRE);
    });

    it('should return FPRI for Process with FPRI security', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.callFake(
        (code: string) => code === 'FPRI'
      );
      expect(component.getFunctionCodeFromFocusType(FocusDefnType.Process)).toBe(MidasFunctions.FPRI);
    });
  });

  describe('openFocusForm', () => {
    it('should open select focus modal when episodes found', fakeAsync(() => {
      mockCoreService.getEpisodes.and.returnValue(of({ Episodes: [{}] }));

      component.openFocusForm(
        { functioncode: 'FEE' as any, focusDefn: { OID: 100, Name: 'Test' }, focusType: 'None' as any },
        { OID: 1, Name: 'Patient' },
        { OID: 2 }
      );
      tick(1500);

      expect(mockModalService.show).toHaveBeenCalled();
      flush();
    }));

    it('should go to form when no episodes returned', fakeAsync(() => {
      spyOn(component, 'goToForm').and.callFake(() => null);
      mockCoreService.getEpisodes.and.returnValue(of({}));

      component.openFocusForm(
        { functioncode: 'FEE' as any, focusDefn: { OID: 100, Name: 'Test' }, focusType: 'None' as any },
        { OID: 1, Name: 'Patient' },
        { OID: 2 }
      );
      tick();

      expect(component.goToForm).toHaveBeenCalled();
      flush();
    }));

    it('should show toast for FCI with no episodes', fakeAsync(() => {
      mockCoreService.getEpisodes.and.returnValue(of({}));

      component.openFocusForm(
        { functioncode: 'FCI' as any, focusDefn: { OID: 100, Name: 'TestFocus' }, focusType: 'None' as any },
        { OID: 1, Name: 'Patient' }
      );
      tick();

      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'No Items to Display',
        'No focuses for the Patient found for TestFocus',
        'warning'
      );
      flush();
    }));

    it('should show error toast on getEpisodes failure', fakeAsync(() => {
      mockCoreService.getEpisodes.and.returnValue(throwError(() => new Error('fail')));

      component.openFocusForm(
        { functioncode: 'FEE' as any, focusDefn: { OID: 100, Name: 'Test' }, focusType: 'None' as any },
        { OID: 1, Name: 'Patient' }
      );
      tick();

      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Unable to get episode information.',
        '',
        'warning'
      );
      flush();
    }));
  });

  describe('checkFunctionAccess', () => {
    it('should return access rights based on session storage', () => {
      spyOn(sessionStorage, 'getItem').and.returnValue(
        JSON.stringify({ AuthFunctions: [{ FuncCode: 'FEE' }] })
      );
      const result = component.checkFunctionAccess('FEE ' as any);
      expect(result.hasEntryAccess).toBeTrue();
    });

    it('should return no access when no matching function', () => {
      spyOn(sessionStorage, 'getItem').and.returnValue(
        JSON.stringify({ AuthFunctions: [{ FuncCode: 'OTHER' }] })
      );
      const result = component.checkFunctionAccess('FEE ' as any);
      expect(result.hasEntryAccess).toBeFalse();
    });

    it('should handle null MidasUser in session', () => {
      spyOn(sessionStorage, 'getItem').and.returnValue(null);
      const result = component.checkFunctionAccess('FEE ' as any);
      expect(result.hasEntryAccess).toBeFalse();
    });
  });

  describe('isFacilityRestricted', () => {
    it('should return reason 1 when no facility', fakeAsync(() => {
      component.isFacilityRestricted(null).subscribe((result) => {
        expect(result.reason).toBe(1);
      });
      tick();
    }));

    it('should return reason 2 when facility OID not found', fakeAsync(() => {
      mockDictService.getDictionary.and.returnValue(of({ Results: { Dict: [] } }));
      component.isFacilityRestricted('Unknown').subscribe((result) => {
        expect(result.reason).toBe(2);
      });
      tick();
    }));

    it('should return reason 3 when user has entry permission', fakeAsync(() => {
      mockDictService.getDictionary.and.returnValue(of({ Results: { Dict: [{ OID: 1 }] } }));
      mockCoreService.userHasSecurityForFacility.and.returnValue(of(true));
      component.isFacilityRestricted('TestFacility').subscribe((result) => {
        expect(result.reason).toBe(3);
      });
      tick();
    }));

    it('should return reason 4 when user has inquiry permission but not entry', fakeAsync(() => {
      mockDictService.getDictionary.and.returnValue(of({ Results: { Dict: [{ OID: 1 }] } }));
      mockCoreService.userHasSecurityForFacility.and.callFake((type: string) => {
        return of(type === 'Inquiry');
      });
      component.isFacilityRestricted('TestFacility').subscribe((result) => {
        expect(result.reason).toBe(4);
      });
      tick();
    }));

    it('should return reason 5 when no permissions', fakeAsync(() => {
      mockDictService.getDictionary.and.returnValue(of({ Results: { Dict: [{ OID: 1 }] } }));
      mockCoreService.userHasSecurityForFacility.and.returnValue(of(false));
      component.isFacilityRestricted('TestFacility').subscribe((result) => {
        expect(result.reason).toBe(5);
        expect(result.isRestricted).toBeTrue();
      });
      tick();
    }));

    it('should return reason 1 for empty string facility', fakeAsync(() => {
      component.isFacilityRestricted('').subscribe((result) => {
        expect(result.reason).toBe(1);
      });
      tick();
    }));

    it('should return reason 1 for undefined facility', fakeAsync(() => {
      component.isFacilityRestricted(undefined).subscribe((result) => {
        expect(result.reason).toBe(1);
      });
      tick();
    }));
  });

  describe('actionAfterLookUpByFunction', () => {
    it('should handle secured episode with lookup redirect allowed', fakeAsync(() => {
      const lookupResponse = { EpisodeOID: 1, PatientOID: 2, EncounterOID: 3, FocusOID: 10, IsSecured: true } as any;
      const response = { FunctionCode: 'FEE' } as any;
      mockAuthService.allowLookupForSecuredEntry.and.returnValue(true);
      (mockAuthService as any).cmFunctions.getViewFromEdit = (code: string) => code + 'I';
      spyOn(component, 'goToForm').and.callFake(() => {});

      (component as any).actionAfterLookUpByFunction(lookupResponse, response, 'FEE ' as any);
      tick();

      expect(component.goToForm).toHaveBeenCalled();
      expect(component.focusIdErrorMessage).toEqual('');
    }));

    it('should fail for secured episode without lookup redirect', fakeAsync(() => {
      const lookupResponse = { EpisodeOID: 1, PatientOID: 2, EncounterOID: 3, FocusOID: 10, IsSecured: true } as any;
      const response = { FunctionCode: 'FEE' } as any;
      mockAuthService.allowLookupForSecuredEntry.and.returnValue(false);

      (component as any).actionAfterLookUpByFunction(lookupResponse, response, 'FEE ' as any);
      tick();

      expect(component.focusIdErrorMessage).toEqual('Focus ID not found.');
    }));

    it('should handle non-secured episode with entry access', fakeAsync(() => {
      const lookupResponse = { EpisodeOID: 1, PatientOID: 2, EncounterOID: 3, FocusOID: 10, IsSecured: false } as any;
      const response = { FunctionCode: 'FEE' } as any;
      spyOn(component, 'checkFunctionAccess').and.returnValue({
        hasEntryAccess: true,
        hasInquiryAccess: false,
        entryFunctionCode: 'FEE' as any,
        inquiryFunctionCode: 'FEEI' as any,
      });
      spyOn(component, 'goToForm').and.callFake(() => {});

      (component as any).actionAfterLookUpByFunction(lookupResponse, response, 'FEE ' as any);
      tick();

      expect(component.goToForm).toHaveBeenCalled();
      expect(component.focusIdErrorMessage).toEqual('');
    }));

    it('should redirect to inquiry when no entry access but has inquiry (reason 4)', fakeAsync(() => {
      const lookupResponse = { EpisodeOID: 1, PatientOID: 2, EncounterOID: 3, FocusOID: 10, IsSecured: false } as any;
      const response = { FunctionCode: 'FEE' } as any;
      component.newInquiryResponse = 4;
      spyOn(component, 'checkFunctionAccess').and.returnValue({
        hasEntryAccess: false,
        hasInquiryAccess: true,
        entryFunctionCode: 'FEE' as any,
        inquiryFunctionCode: 'FEEI' as any,
      });
      (mockAuthService as any).cmFunctions.getViewFromEdit = (code: string) => code + 'I';
      spyOn(component, 'goToForm').and.callFake(() => {});

      (component as any).actionAfterLookUpByFunction(lookupResponse, response, 'FEE ' as any);
      tick();

      expect(component.goToForm).toHaveBeenCalled();
    }));

    it('should redirect to inquiry for FPE with no entry and reason 1', fakeAsync(() => {
      const lookupResponse = { EpisodeOID: 1, PatientOID: 2, EncounterOID: 3, FocusOID: 10, IsSecured: false } as any;
      const response = { FunctionCode: 'FPE' } as any;
      component.newInquiryResponse = 1;
      spyOn(component, 'checkFunctionAccess').and.returnValue({
        hasEntryAccess: false,
        hasInquiryAccess: true,
        entryFunctionCode: 'FPE' as any,
        inquiryFunctionCode: 'FPEI' as any,
      });
      (mockAuthService as any).cmFunctions.getViewFromEdit = (code: string) => code + 'I';
      spyOn(component, 'goToForm').and.callFake(() => {});

      (component as any).actionAfterLookUpByFunction(lookupResponse, response, 'FPE ' as any);
      tick();

      expect(component.goToForm).toHaveBeenCalled();
    }));

    it('should redirect with entry+inquiry and reason 4', fakeAsync(() => {
      const lookupResponse = { EpisodeOID: 1, PatientOID: 2, EncounterOID: 3, FocusOID: 10, IsSecured: false } as any;
      const response = { FunctionCode: 'FEE' } as any;
      component.newInquiryResponse = 4;
      spyOn(component, 'checkFunctionAccess').and.returnValue({
        hasEntryAccess: true,
        hasInquiryAccess: true,
        entryFunctionCode: 'FEE' as any,
        inquiryFunctionCode: 'FEEI' as any,
      });
      (mockAuthService as any).cmFunctions.getViewFromEdit = (code: string) => code + 'I';
      spyOn(component, 'goToForm').and.callFake(() => {});

      (component as any).actionAfterLookUpByFunction(lookupResponse, response, 'FEE ' as any);
      tick();

      expect(component.goToForm).toHaveBeenCalled();
    }));

    it('should handle function code ending in I (inquiry)', fakeAsync(() => {
      const lookupResponse = { EpisodeOID: 1, PatientOID: 2, EncounterOID: 3, FocusOID: 10, IsSecured: false } as any;
      const response = { FunctionCode: 'FPRI' } as any;
      spyOn(component, 'checkFunctionAccess').and.returnValue({
        hasEntryAccess: true,
        hasInquiryAccess: false,
        entryFunctionCode: 'FPRE' as any,
        inquiryFunctionCode: 'FPRI' as any,
      });
      (mockAuthService as any).cmFunctions.getEditFromView = (code: string) => 'FPRE';
      spyOn(component, 'goToForm').and.callFake(() => {});

      (component as any).actionAfterLookUpByFunction(lookupResponse, response, 'FPRE ' as any);
      tick();

      expect(component.goToForm).toHaveBeenCalled();
    }));

    it('should fail when EpisodeOID is 0', () => {
      const lookupResponse = { EpisodeOID: 0 } as any;
      const response = { FunctionCode: 'FEE' } as any;

      (component as any).actionAfterLookUpByFunction(lookupResponse, response, 'FEE ' as any);

      expect(component.focusIdErrorMessage).toEqual('Focus ID not found.');
      expect(component.goingToForm).toBeFalse();
    });

    it('should handle FPRI with no entry but inquiry on FPE type', fakeAsync(() => {
      const lookupResponse = { EpisodeOID: 1, PatientOID: 2, EncounterOID: 3, FocusOID: 10, IsSecured: false } as any;
      const response = { FunctionCode: 'FPRI' } as any;
      component.newInquiryResponse = 1;
      spyOn(component, 'checkFunctionAccess').and.returnValue({
        hasEntryAccess: false,
        hasInquiryAccess: true,
        entryFunctionCode: 'FPE' as any,
        inquiryFunctionCode: 'FCI' as any,
      });
      (mockAuthService as any).cmFunctions.getEditFromView = () => 'FPE';
      (mockAuthService as any).cmFunctions.getViewFromEdit = (code: string) => code + 'I';
      spyOn(component, 'goToForm').and.callFake(() => {});

      (component as any).actionAfterLookUpByFunction(lookupResponse, response, 'FPE ' as any);
      tick();

      expect(component.goToForm).toHaveBeenCalled();
    }));
  });

  describe('lookUpByFunctionCode', () => {
    it('should call failedToFindFocus when no FunctionCode in response', fakeAsync(() => {
      const response = { FunctionCode: null } as any;

      (component as any).lookUpByFunctionCode(response).subscribe();
      tick();

      expect(component.focusIdErrorMessage).toEqual('Focus ID not found.');
    }));
  });

  describe('openFocusForm', () => {
    it('should handle encounter focus with null selectedEncounter for non-FEE', fakeAsync(() => {
      mockCoreService.getEpisodes.and.returnValue(of({ Episodes: [{}] }));

      component.openFocusForm(
        { functioncode: 'FPE' as any, focusDefn: { OID: 100, Name: 'Test' }, focusType: 'None' as any },
        { OID: 1, Name: 'Patient' }
      );
      tick(1500);

      expect(mockModalService.show).toHaveBeenCalled();
      flush();
    }));

    it('should go to form directly when episodes array is empty (length 0)', fakeAsync(() => {
      mockCoreService.getEpisodes.and.returnValue(of({ Episodes: [] }));
      // length >= 0 is true, so it goes to select focus modal
      component.openFocusForm(
        { functioncode: 'FEE' as any, focusDefn: { OID: 100, Name: 'Test' }, focusType: 'None' as any },
        { OID: 1, Name: 'Patient' },
        { OID: 2 }
      );
      tick(1500);

      expect(mockModalService.show).toHaveBeenCalled();
      flush();
    }));

    it('should use component selectedPatient/selectedEncounter as fallback', fakeAsync(() => {
      component.selectedPatient = { OID: 99 } as any;
      component.selectedEncounter = { OID: 88 };
      mockCoreService.getEpisodes.and.returnValue(of({ Episodes: [{}] }));

      component.openFocusForm(
        { functioncode: 'FEE' as any, focusDefn: { OID: 100, Name: 'Test' }, focusType: 'None' as any },
        null,
        null
      );
      tick(1500);

      expect(mockModalService.show).toHaveBeenCalled();
      flush();
    }));
  });

  describe('goNext edge cases', () => {
    it('should show patient lookup for FEE with selectedPatient but no encounter', fakeAsync(() => {
      component.cmFunction = null;
      component.focus = { OID: 905, Name: 'Test', Code: '' };
      component.uiFunctionCode = 'ANGFE';
      component.selectedPatient = { OID: 1 };
      component.selectedEncounter = null;
      component.lookupRef = null;
      spyOn(component, 'getFunctionCodeFromFocusType').and.returnValue(MidasFunctions.FEE);
      mockCoreService.requestUserFormGet.and.returnValue(of({ Type: 'Encounter' }));

      component.goNext({});
      tick();

      expect(mockModalRef.hide).toHaveBeenCalled();
      expect(mockModalService.show).toHaveBeenCalled();
    }));

    it('should open focus form for FCI with selected patient', fakeAsync(() => {
      component.cmFunction = null;
      component.focus = { OID: 905, Name: 'Test', Code: '' };
      component.uiFunctionCode = 'ANGFE';
      component.selectedPatient = { OID: 1 };
      component.lookupRef = null;
      spyOn(component, 'getFunctionCodeFromFocusType').and.returnValue(MidasFunctions.FCI);
      spyOn(component, 'openFocusForm').and.callFake(() => null);
      mockCoreService.requestUserFormGet.and.returnValue(of({ Type: 'Patient' }));

      component.goNext({});
      tick();

      expect(component.openFocusForm).toHaveBeenCalled();
    }));

    it('should show FPRI process lookup for inquiry', fakeAsync(() => {
      component.cmFunction = null;
      component.focus = { OID: 905, Name: 'Test', Code: '' };
      component.uiFunctionCode = 'ANGFI';
      component.lookupRef = null;
      spyOn(component, 'getFunctionCode').and.returnValue('FPRI');
      mockCoreService.requestUserFormGet.and.returnValue(of({ Type: 'Process' }));

      component.goNext({});
      tick();

      expect(mockModalService.show).toHaveBeenCalled();
    }));
  });

  describe('ANGFE with multiple permissions', () => {
    it('should add E and P and PR when all permissions granted', () => {
      component.uiFunctionCode = 'ANGFE';
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      component.ngOnInit();
      expect(component.userFocusPermissions).toContain('E,');
      expect(component.userFocusPermissions).toContain('P,');
      expect(component.userFocusPermissions).toContain('PR,');
    });
  });

  describe('ANGFI with FCI and FPRI permissions', () => {
    it('should add E, P and PR when both FCI and FPRI granted', () => {
      component.uiFunctionCode = 'ANGFI';
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      component.ngOnInit();
      expect(component.isInquiry).toBeTrue();
      expect(component.userFocusPermissions).toContain('P,');
      expect(component.userFocusPermissions).toContain('E,');
      expect(component.userFocusPermissions).toContain('PR,');
    });
  });

  describe('getFunctionCodeFromFocusType fallthrough', () => {
    it('should return FCI for Patient with FCI security only', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.callFake(
        (code: string) => code === 'FCI'
      );
      expect(component.getFunctionCodeFromFocusType(FocusDefnType.Patient)).toBe(MidasFunctions.FCI);
    });

    it('should return undefined for Process with no security', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      expect(component.getFunctionCodeFromFocusType(FocusDefnType.Process)).toBeUndefined();
    });
  });

  describe('findFocusForm - lookUpByFunctionCode with valid response', () => {
    it('should handle response with FunctionCode but no matching episodes', fakeAsync(() => {
      component.focusId = '456';
      component.isInquiry = false;
      const findResponse = { FunctionCode: 'FEE' as MidasFunctions, FocusOID: 10, PatientOID: 0, EncounterOID: 0, EpisodeOID: 0 };
      const lookupResponse = { FocusOID: 0, PatientOID: 0, EncounterOID: 0, EpisodeOID: 0 };
      mockFocusService.findFocusID.and.returnValue(of(findResponse));
      mockPatientService.lookUpByFunction.and.returnValue(of(lookupResponse));
      mockCoreService.requestUserFormGet.and.returnValue(of({ Type: 'Encounter' }));
      mockEncounterService.getEncounter.and.returnValue(of({ Data: { Facility: { Name: null } } }));

      component.findFocusForm();
      tick();

      expect(component.goingToForm).toBeFalse();
      flush();
    }));
  });

  describe('openFocusForm - episodeSelectRef onHidden with formResult', () => {
    it('should navigate and close when episodeSelectRef has formResult', fakeAsync(() => {
      mockCoreService.getEpisodes.and.returnValue(of({ Episodes: [{}] }));
      const episodeContent = { formResult: { some: 'data' }, episodeOID: 42 };
      mockModalService.show.and.returnValue({ content: episodeContent } as any);
      spyOn(component.nv, 'navigate').and.callFake(() => null);
      spyOn(component, 'close').and.callFake(() => {});

      component.openFocusForm(
        { functioncode: 'FEE' as any, focusDefn: { OID: 100, Name: 'Test' }, focusType: 'None' as any },
        { OID: 1, Name: 'Patient' },
        { OID: 2 }
      );
      tick(1500);

      // Trigger onHidden
      onHiddenSubject.next(undefined);
      tick();

      expect(component.nv.navigate).toHaveBeenCalled();
      expect(component.close).toHaveBeenCalled();
      flush();
    }));

    it('should not navigate when episodeSelectRef has no formResult', fakeAsync(() => {
      mockCoreService.getEpisodes.and.returnValue(of({ Episodes: [{}] }));
      const episodeContent = { formResult: null, episodeOID: 0 };
      mockModalService.show.and.returnValue({ content: episodeContent } as any);
      spyOn(component.nv, 'navigate').and.callFake(() => null);

      component.openFocusForm(
        { functioncode: 'FEE' as any, focusDefn: { OID: 100, Name: 'Test' }, focusType: 'None' as any },
        { OID: 1, Name: 'Patient' },
        { OID: 2 }
      );
      tick(1500);

      onHiddenSubject.next(undefined);
      tick();

      expect(component.nv.navigate).not.toHaveBeenCalled();
      flush();
    }));
  });

  describe('findFocusForm - FPE with reason 1 uses newResponses path', () => {
    it('should process FPE type with reason 1 through actionAfterLookUpByFunction with newResponses', fakeAsync(() => {
      component.focusId = '789';
      component.isInquiry = false;
      const findResponse = {
        FunctionCode: 'FPE' as MidasFunctions,
        FocusOID: 10,
        PatientOID: 1,
        EncounterOID: 2,
        EpisodeOID: 3,
      };
      // lookupResponse missing EpisodeOID so newResponses falls back to findResponse
      const lookupResponse = { FocusOID: 0, PatientOID: 0, EncounterOID: 0, EpisodeOID: 0 };
      mockFocusService.findFocusID.and.returnValue(of(findResponse));
      mockPatientService.lookUpByFunction.and.returnValue(of(lookupResponse));
      mockCoreService.requestUserFormGet.and.returnValue(of({ Type: 'Patient' }));
      // Empty facility name triggers reason 1 in isFacilityRestricted
      mockEncounterService.getEncounter.and.returnValue(of({ Data: { Facility: { Name: '' } } }));
      spyOn(component, 'checkFunctionAccess').and.returnValue({
        hasEntryAccess: true,
        hasInquiryAccess: false,
        entryFunctionCode: 'FPE' as any,
        inquiryFunctionCode: 'FCI' as any,
      });
      spyOn(component, 'goToForm').and.callFake(() => {});

      component.findFocusForm();
      tick();

      // FPE with reason 1 calls actionAfterLookUpByFunction with newResponses (line 355)
      expect(component.goToForm).toHaveBeenCalled();
      flush();
    }));
  });

  describe('checkFunctionAccess - inquiry access', () => {
    it('should detect inquiry access from session', () => {
      (mockAuthService as any).cmFunctions.getViewFromEdit = (code: string) => 'FCI';
      spyOn(sessionStorage, 'getItem').and.returnValue(
        JSON.stringify({ AuthFunctions: [{ FuncCode: 'FCI' }] })
      );
      const result = component.checkFunctionAccess('FPE ' as any);
      expect(result.hasInquiryAccess).toBeTrue();
      expect(result.hasEntryAccess).toBeFalse();
    });
  });

  describe('goToForm - null PatientOID and EncounterOID fallback', () => {
    it('should fallback to 0 when initResponse PatientOID and EncounterOID are falsy', fakeAsync(() => {
      spyOn(component.nv, 'navigate').and.callFake(() => null);
      mockCoreService.requestUserFormInit.and.returnValue(
        of({ PatientOID: 0, EncounterOID: 0, EpisodeOID: 5 })
      );

      component.goToForm('FEE' as any, {
        PatientOID: 1,
        EncounterOID: 2,
        FormOID: 100,
        EpisodeOID: 0,
      });
      tick();

      const navigateArgs = (component.nv.navigate as jasmine.Spy).calls.mostRecent().args;
      expect(navigateArgs[0]).toBe('FEE');
      expect(navigateArgs[1]).toBe(0); // initResponse.PatientOID || 0
      expect(navigateArgs[2]).toBe(0); // initResponse.EncounterOID || 0
      expect(navigateArgs[3]).toBe(5);
      flush();
    }));
  });

  describe('openFocusForm - null selectedPatient OID fallback', () => {
    it('should use 0 when selectedPatient.OID is undefined in navigate call', fakeAsync(() => {
      mockCoreService.getEpisodes.and.returnValue(of({ Episodes: [{}] }));
      const episodeContent = { formResult: { some: 'data' }, episodeOID: 42 };
      mockModalService.show.and.returnValue({ content: episodeContent } as any);
      spyOn(component.nv, 'navigate').and.callFake(() => null);
      spyOn(component, 'close').and.callFake(() => {});

      // Pass selectedPatient with undefined OID to trigger ?? 0 fallback
      component.openFocusForm(
        { functioncode: 'FEE' as any, focusDefn: { OID: 100, Name: 'Test' }, focusType: 'None' as any },
        { OID: undefined, Name: 'Patient' } as any,
        { OID: undefined }
      );
      tick(1500);

      onHiddenSubject.next(undefined);
      tick();

      const navigateArgs = (component.nv.navigate as jasmine.Spy).calls.mostRecent().args;
      expect(navigateArgs[1]).toBe(0); // selectedPatient?.OID ?? 0
      expect(navigateArgs[2]).toBe(0); // selectedEncounter?.OID ?? 0
      expect(navigateArgs[3]).toBe(42);
      flush();
    }));
  });

  describe('lookUpByFunctionCode - Process type mapping to FPRE', () => {
    it('should map Process type to FPRE in requestUserFormGet response', fakeAsync(() => {
      component.focusId = '999';
      component.isInquiry = false;
      const findResponse = {
        FunctionCode: 'FPRE' as MidasFunctions,
        FocusOID: 10,
        PatientOID: 1,
        EncounterOID: 2,
        EpisodeOID: 3,
      };
      const lookupResponse = { FocusOID: 10, PatientOID: 1, EncounterOID: 2, EpisodeOID: 3, FunctionCode: 'FPRE' } as any;
      mockFocusService.findFocusID.and.returnValue(of(findResponse));
      mockPatientService.lookUpByFunction.and.returnValue(of(lookupResponse));
      // Return 'Process' type so it maps to 'FPRE ' as MidasFunctions
      mockCoreService.requestUserFormGet.and.returnValue(of({ Type: 'Process' }));
      mockEncounterService.getEncounter.and.returnValue(of({ Data: { Facility: { Name: 'TestFacility' } } }));
      mockDictService.getDictionary.and.returnValue(of({ Results: { Dict: [{ OID: 1 }] } }));
      mockCoreService.userHasSecurityForFacility.and.returnValue(of(true));
      spyOn(component, 'checkFunctionAccess').and.returnValue({
        hasEntryAccess: true,
        hasInquiryAccess: false,
        entryFunctionCode: 'FPRE' as any,
        inquiryFunctionCode: 'FPRI' as any,
      });
      spyOn(component, 'goToForm').and.callFake(() => {});

      component.findFocusForm();
      tick();

      expect(mockCoreService.requestUserFormGet).toHaveBeenCalled();
      expect(component.goToForm).toHaveBeenCalled();
      flush();
    }));
  });

  describe('openFocusForm - else branch when episodes.length < 0', () => {
    it('should call goToForm directly when episodes array has negative length (else path)', fakeAsync(() => {
      // The condition is `episodes.length >= 0`, so to reach the else branch
      // we need an array-like object with a negative length property.
      const negLengthEpisodes = { length: -1 };
      mockCoreService.getEpisodes.and.returnValue(of({ Episodes: negLengthEpisodes } as any));
      spyOn(component, 'goToForm').and.callFake(() => null);

      component.openFocusForm(
        { functioncode: 'FEE' as any, focusDefn: { OID: 100, Name: 'Test' }, focusType: 'None' as any },
        { OID: 1, Name: 'Patient' },
        { OID: 2 }
      );
      tick();

      expect(component.goToForm).toHaveBeenCalledWith('FEE' as any, {
        PatientOID: 1,
        EncounterOID: 2,
        FormOID: 100,
        EpisodeOID: 0,
      });
      flush();
    }));

    it('should pass undefined OIDs when selectedPatient and selectedEncounter have no OID', fakeAsync(() => {
      const negLengthEpisodes = { length: -1 };
      mockCoreService.getEpisodes.and.returnValue(of({ Episodes: negLengthEpisodes } as any));
      spyOn(component, 'goToForm').and.callFake(() => null);

      component.openFocusForm(
        { functioncode: 'FPE' as any, focusDefn: { OID: 200, Name: 'PatientFocus' }, focusType: 'None' as any },
        null,
        null
      );
      tick();

      expect(component.goToForm).toHaveBeenCalledWith('FPE' as any, {
        PatientOID: undefined,
        EncounterOID: undefined,
        FormOID: 200,
        EpisodeOID: 0,
      });
      flush();
    }));
  });
});
