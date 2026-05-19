import { ComponentFixture, TestBed } from '@angular/core/testing';
import { IndicatorDrilldownComponent } from './indicator-drilldown.component';
import { Router, ActivatedRoute } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { IndicatorDrilldownService } from 'src/cm-services/reporting/indicator-drilldown.service';
import {
  PatientService,
  AuthenticationService,
  CoreService,
  LockingService,
  EncounterService,
} from 'src/cm-services/public-api';
import { HelpService } from 'src/cm-help/service/help.service';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { Subject, BehaviorSubject, of } from 'rxjs';
import { ToastrService } from 'ngx-toastr';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { NgxSpinnerService } from 'ngx-spinner';
import { MidasFunctions, SmarTrackCompileEncounterItem } from 'projects/cm-midas-api';
import { CMFunction } from 'src/cm-model/classes/care-management-functions';

/**
 * Unit tests for access adjustment and security validation
 * Tests all 8 scenarios for function code downgrade/upgrade
 */
describe('IndicatorDrilldownComponent - Access Adjustment', () => {
  let component: IndicatorDrilldownComponent;
  let fixture: ComponentFixture<IndicatorDrilldownComponent>;
  let authenticationServiceMock: any;
  let coreServiceMock: any;

  const mockEncounter: SmarTrackCompileEncounterItem = {
    EncounterLFN: 123,
    PatientLFN: 456,
    DisplayData: [],
  };

  const mockMidasUserBase = {
    SessionID: '123',
    OID: 999,
    Name: 'Test User',
  };

  beforeEach(async () => {
    authenticationServiceMock = {
      cmFunctions: {
        getFavoriteListDataForItem: jasmine.createSpy('getFavoriteListDataForItem').and.callFake((code) => ({
          FunctionCode: code,
          DisplayName: `Function ${code}`,
        } as CMFunction)),
        getViewFromEdit: jasmine.createSpy('getViewFromEdit').and.callFake((code: string) => {
          // RE → RI, CME → CI, etc.
          if (code === MidasFunctions.RE) return MidasFunctions.RI;
          if (code === MidasFunctions.CME) return MidasFunctions.CI;
          if (code === MidasFunctions.RI) return MidasFunctions.RI; // inquiry returns itself
          if (code === MidasFunctions.CI) return MidasFunctions.CI;
          return null;
        }),
        getEditFromView: jasmine.createSpy('getEditFromView').and.callFake((code: string) => {
          // RI → RE, CI → CME, etc.
          if (code === MidasFunctions.RI) return MidasFunctions.RE;
          if (code === MidasFunctions.CI) return MidasFunctions.CME;
          if (code === MidasFunctions.RE) return MidasFunctions.RE; // entry returns itself
          if (code === MidasFunctions.CME) return MidasFunctions.CME;
          return null;
        }),
        getFunctionFromFunctionCode: jasmine.createSpy('getFunctionFromFunctionCode').and.callFake((code) => ({
          FunctionCode: code,
          FeatureLevel: 'EPI',
          GlobalReference: ['MIDRM'],
        })),
      },
      hasFunctionOrWorklistFunctionSecurity: jasmine.createSpy('hasFunctionOrWorklistFunctionSecurity'),
      isFunctionSupported: jasmine.createSpy('isFunctionSupported').and.returnValue(true),
      getUser: jasmine.createSpy('getUser').and.returnValue({ OID: 999 }),
    };

    coreServiceMock = {
      userHasSecurityForEncounter: jasmine.createSpy('userHasSecurityForEncounter').and.returnValue(of({})),
      getEpisodes: jasmine.createSpy('getEpisodes').and.returnValue(of({ Episodes: [] })),
    };

    await TestBed.configureTestingModule({
      imports: [IndicatorDrilldownComponent],
      providers: [
        {
          provide: Router,
          useValue: {
            navigate: jasmine.createSpy('navigate'),
            url: '/reporting/indicator-drilldown/GIND',
            events: new Subject(),
          },
        },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: {
                get: () => null,
              },
            },
          },
        },
        {
          provide: OpenitemsService,
          useValue: {
            pillCloseEvent: new Subject<any>(),
            openItems$: new BehaviorSubject([]),
            activeItem$: new BehaviorSubject(null),
            getOrInitializePill: jasmine.createSpy('getOrInitializePill').and.returnValue(false),
          },
        },
        {
          provide: BsModalService,
          useValue: {
            show: jasmine.createSpy('show').and.returnValue({ content: {} }),
            onHidden: new Subject(),
          },
        },
        {
          provide: IndicatorDrilldownService,
          useValue: {
            getDrillDownResults: jasmine.createSpy('getDrillDownResults').and.returnValue(of({})),
            getEncounters: jasmine.createSpy('getEncounters').and.returnValue(of({ EncounterItems: [], Labels: [] })),
            getIndicatorDefinition: jasmine.createSpy('getIndicatorDefinition').and.returnValue(of({})),
            getIdTypes: jasmine.createSpy('getIdTypes').and.returnValue(of({ Types: [] })),
          },
        },
        { provide: PatientService, useValue: { clearPatient: jasmine.createSpy('clearPatient') } },
        { provide: HelpService, useValue: { loadHelpDocument: jasmine.createSpy('loadHelpDocument') } },
        { provide: AuthenticationService, useValue: authenticationServiceMock },
        { provide: CoreService, useValue: coreServiceMock },
        { provide: LockingService, useValue: {} },
        {
          provide: EncounterService,
          useValue: { isDischargeTypeOutpatient: jasmine.createSpy('isDischargeTypeOutpatient').and.returnValue(of(false)) },
        },
        { provide: ToastrService, useValue: {} },
        { provide: ToastNotificationService, useValue: { genericToast: jasmine.createSpy('genericToast') } },
        { provide: NgxSpinnerService, useValue: { show: jasmine.createSpy('show'), hide: jasmine.createSpy('hide') } },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(IndicatorDrilldownComponent);
    component = fixture.componentInstance;
  });

  /**
   * Scenario 1: User has RE (entry), Indicator requires RI (inquiry)
   * Expected: Opens RI, validates with RE security
   */
  describe('Scenario 1: Entry user + Inquiry indicator', () => {
    beforeEach(() => {
      const midasUser = {
        ...mockMidasUserBase,
        AuthFunctions: [{ FuncCode: MidasFunctions.RE }], // User has RE only
      };
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(midasUser));
    });

    it('should return navigationCode=RI and securityCode=RE', () => {
      const result = (component as any).checkFunctionAccessAndDowngrade(MidasFunctions.RI);
      expect(result.navigationCode).toBe(MidasFunctions.RI);
      expect(result.securityCode).toBe(MidasFunctions.RE);
    });

    it('should validate security with RE (entry) code', () => {
      component.allowedModules.set('RI');
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.callFake((code) => code === MidasFunctions.RE);
      fixture.detectChanges();

      spyOn<any>(component, 'validateSecurityAndNavigate');
      const module = (component as any).getModuleWithAccessAdjustment();

      expect(module).not.toBeNull();
      expect(module.securityCode).toBe(MidasFunctions.RE);
    });

    it('should call userHasSecurityForEncounter with RE code', () => {
      component.allowedModules.set('RI');
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      fixture.detectChanges();

      component.onOpenEncounter(mockEncounter);

      expect(coreServiceMock.userHasSecurityForEncounter).toHaveBeenCalledWith(MidasFunctions.RE, 123, '0');
    });
  });

  /**
   * Scenario 2: User has RI (inquiry), Indicator requires RI (inquiry)
   * Expected: Opens RI, validates with RI security (exact match)
   */
  describe('Scenario 2: Inquiry user + Inquiry indicator', () => {
    beforeEach(() => {
      const midasUser = {
        ...mockMidasUserBase,
        AuthFunctions: [{ FuncCode: MidasFunctions.RI }], // User has RI only
      };
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(midasUser));
    });

    it('should return navigationCode=RI and securityCode=RI (exact match)', () => {
      const result = (component as any).checkFunctionAccessAndDowngrade(MidasFunctions.RI);
      expect(result.navigationCode).toBe(MidasFunctions.RI);
      expect(result.securityCode).toBe(MidasFunctions.RI);
    });

    it('should validate security with RI code', () => {
      component.allowedModules.set('RI');
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      fixture.detectChanges();

      component.onOpenEncounter(mockEncounter);

      expect(coreServiceMock.userHasSecurityForEncounter).toHaveBeenCalledWith(MidasFunctions.RI, 123, '0');
    });
  });

  /**
   * Scenario 3: User has RE+RI (all access), Indicator requires RE (entry)
   * Expected: Opens RE, validates with RE security (exact match)
   */
  describe('Scenario 3: All access + Entry indicator', () => {
    beforeEach(() => {
      const midasUser = {
        ...mockMidasUserBase,
        AuthFunctions: [{ FuncCode: MidasFunctions.RE }, { FuncCode: MidasFunctions.RI }],
      };
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(midasUser));
    });

    it('should return navigationCode=RE and securityCode=RE (exact match)', () => {
      const result = (component as any).checkFunctionAccessAndDowngrade(MidasFunctions.RE);
      expect(result.navigationCode).toBe(MidasFunctions.RE);
      expect(result.securityCode).toBe(MidasFunctions.RE);
    });

    it('should validate security with RE code', () => {
      component.allowedModules.set('RE');
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      fixture.detectChanges();

      component.onOpenEncounter(mockEncounter);

      expect(coreServiceMock.userHasSecurityForEncounter).toHaveBeenCalledWith(MidasFunctions.RE, 123, '0');
    });
  });

  /**
   * Scenario 4: User has RE (entry), Indicator requires RE (entry)
   * Expected: Opens RE, validates with RE security (exact match)
   */
  describe('Scenario 4: Entry user + Entry indicator', () => {
    beforeEach(() => {
      const midasUser = {
        ...mockMidasUserBase,
        AuthFunctions: [{ FuncCode: MidasFunctions.RE }],
      };
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(midasUser));
    });

    it('should return navigationCode=RE and securityCode=RE (exact match)', () => {
      const result = (component as any).checkFunctionAccessAndDowngrade(MidasFunctions.RE);
      expect(result.navigationCode).toBe(MidasFunctions.RE);
      expect(result.securityCode).toBe(MidasFunctions.RE);
    });
  });

  /**
   * Scenario 5: User has RE+RI (all access), Indicator requires RI (inquiry)
   * Expected: Opens RI, validates with RI security (exact match)
   */
  describe('Scenario 5: All access + Inquiry indicator', () => {
    beforeEach(() => {
      const midasUser = {
        ...mockMidasUserBase,
        AuthFunctions: [{ FuncCode: MidasFunctions.RE }, { FuncCode: MidasFunctions.RI }],
      };
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(midasUser));
    });

    it('should return navigationCode=RI and securityCode=RI (exact match)', () => {
      const result = (component as any).checkFunctionAccessAndDowngrade(MidasFunctions.RI);
      expect(result.navigationCode).toBe(MidasFunctions.RI);
      expect(result.securityCode).toBe(MidasFunctions.RI);
    });
  });

  /**
   * Scenario 6 & 7: User has no access, Indicator requires RE or RI
   * Expected: Button enabled but navigation blocked by security
   */
  describe('Scenario 6 & 7: No access', () => {
    beforeEach(() => {
      const midasUser = {
        ...mockMidasUserBase,
        AuthFunctions: [], // No access
      };
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(midasUser));
    });

    it('should return original function code when user has no access', () => {
      const resultRE = (component as any).checkFunctionAccessAndDowngrade(MidasFunctions.RE);
      expect(resultRE.navigationCode).toBe(MidasFunctions.RE);
      expect(resultRE.securityCode).toBe(MidasFunctions.RE);

      const resultRI = (component as any).checkFunctionAccessAndDowngrade(MidasFunctions.RI);
      expect(resultRI.navigationCode).toBe(MidasFunctions.RI);
      expect(resultRI.securityCode).toBe(MidasFunctions.RI);
    });

    it('should filter out modules from availableModulesCache when no access', () => {
      component.allowedModules.set('RE');
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      fixture.detectChanges();

      const cached = (component as any).availableModulesCache();
      expect(cached.length).toBe(0);
    });

    it('should still show hasConfiguredModules as true (button enabled for error messages)', () => {
      component.allowedModules.set('RE');
      component.isLoadingModules.set(false);
      fixture.detectChanges();

      expect(component.hasConfiguredModules()).toBe(true);
    });
  });

  /**
   * Scenario 8: User has RI (inquiry), Indicator requires RE (entry)
   * Expected: Opens RI (downgraded), validates with RI security
   */
  describe('Scenario 8: Inquiry user + Entry indicator', () => {
    beforeEach(() => {
      const midasUser = {
        ...mockMidasUserBase,
        AuthFunctions: [{ FuncCode: MidasFunctions.RI }], // User has RI only
      };
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(midasUser));
    });

    it('should return navigationCode=RI and securityCode=RI (downgraded)', () => {
      const result = (component as any).checkFunctionAccessAndDowngrade(MidasFunctions.RE);
      expect(result.navigationCode).toBe(MidasFunctions.RI);
      expect(result.securityCode).toBe(MidasFunctions.RI);
    });

    it('should validate security with RI code', () => {
      component.allowedModules.set('RE');
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      fixture.detectChanges();

      component.onOpenEncounter(mockEncounter);

      expect(coreServiceMock.userHasSecurityForEncounter).toHaveBeenCalledWith(MidasFunctions.RI, 123, '0');
    });

    it('should update function and config to inquiry mode', () => {
      component.allowedModules.set('RE');
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      fixture.detectChanges();

      const module = (component as any).getModuleWithAccessAdjustment();

      expect(module).not.toBeNull();
      expect(module.func.FunctionCode).toBe(MidasFunctions.RI);
      expect(module.config.FunctionCode).toBe(MidasFunctions.RI);
    });
  });

  /**
   * Test the optimized getModuleWithAccessAdjustment helper
   */
  describe('getModuleWithAccessAdjustment', () => {
    beforeEach(() => {
      const midasUser = {
        ...mockMidasUserBase,
        AuthFunctions: [{ FuncCode: MidasFunctions.RE }],
      };
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(midasUser));
    });

    it('should return null when no modules available', () => {
      component.allowedModules.set('');
      authenticationServiceMock.isFunctionSupported.and.returnValue(false);

      const result = (component as any).getModuleWithAccessAdjustment();

      expect(result).toBeNull();
    });

    it('should return module from cache when available', () => {
      component.allowedModules.set('RE');
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      fixture.detectChanges();

      const result = (component as any).getModuleWithAccessAdjustment();

      expect(result).not.toBeNull();
      expect(result.func).toBeDefined();
      expect(result.config).toBeDefined();
      expect(result.securityCode).toBeDefined();
    });

    it('should fallback to getModuleForWebSupportedFunction when cache is empty', () => {
      component.allowedModules.set('RE');
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      authenticationServiceMock.isFunctionSupported.and.returnValue(true);
      fixture.detectChanges();

      spyOn<any>(component, 'getModuleForWebSupportedFunction').and.returnValue({
        func: { FunctionCode: MidasFunctions.RE } as CMFunction,
        config: { FunctionCode: MidasFunctions.RE },
      });

      const result = (component as any).getModuleWithAccessAdjustment();

      expect((component as any).getModuleForWebSupportedFunction).toHaveBeenCalled();
      expect(result).not.toBeNull();
    });
  });

  /**
   * Test the consolidated validateSecurityAndNavigate method
   */
  describe('validateSecurityAndNavigate', () => {
    it('should navigate when security check passes', () => {
      coreServiceMock.userHasSecurityForEncounter.and.returnValue(of({}));
      const onSuccessSpy = jasmine.createSpy('onSuccess');

      (component as any).validateSecurityAndNavigate(MidasFunctions.RE, 123, onSuccessSpy);

      expect(coreServiceMock.userHasSecurityForEncounter).toHaveBeenCalledWith(MidasFunctions.RE, 123, '0');
      expect(onSuccessSpy).toHaveBeenCalled();
    });

    it('should show warning when security check returns message', () => {
      coreServiceMock.userHasSecurityForEncounter.and.returnValue(of({ Message: 'Access denied' }));
      spyOn<any>(component, 'showSecurityWarning');
      const onSuccessSpy = jasmine.createSpy('onSuccess');

      (component as any).validateSecurityAndNavigate(MidasFunctions.RE, 123, onSuccessSpy);

      expect((component as any).showSecurityWarning).toHaveBeenCalledWith('Access denied');
      expect(onSuccessSpy).not.toHaveBeenCalled();
    });
  });

  /**
   * Test the optimized availableModulesCache with entry-includes-inquiry logic
   */
  describe('availableModulesCache with entry-includes-inquiry', () => {
    it('should include inquiry indicator when user has entry access', () => {
      const midasUser = {
        ...mockMidasUserBase,
        AuthFunctions: [{ FuncCode: MidasFunctions.RE }], // User has RE
      };
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(midasUser));

      component.allowedModules.set('RI'); // Indicator requires RI
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.callFake((code) => {
        // User has exact access to RE, not RI
        return code === MidasFunctions.RE;
      });
      fixture.detectChanges();

      const cached = (component as any).availableModulesCache();

      expect(cached.length).toBe(1);
      expect(cached[0].func.FunctionCode).toBe(MidasFunctions.RI);
    });

    it('should filter out modules when user has no access', () => {
      const midasUser = {
        ...mockMidasUserBase,
        AuthFunctions: [], // No access
      };
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(midasUser));

      component.allowedModules.set('RE');
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      fixture.detectChanges();

      const cached = (component as any).availableModulesCache();

      expect(cached.length).toBe(0);
    });
  });
});
