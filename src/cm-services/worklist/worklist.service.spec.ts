import { HttpClientTestingModule } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { WorklistService } from 'src/cm-services/public-api';
import { WorklistService as ApiWorklistService, SmarTrackRules } from 'projects/cm-midas-api';
import { AuthenticationService } from 'src/cm-services/public-api';
import { of } from 'rxjs';

describe('WorklistService', () => {
  let service: WorklistService;
  let apiWorklistService: ApiWorklistService;
  let authenticationServiceMock: jasmine.SpyObj<AuthenticationService>;

  beforeEach(() => {
    authenticationServiceMock = jasmine.createSpyObj('AuthenticationService', ['isFunctionSupported']);

    TestBed.configureTestingModule({
      imports: [RouterTestingModule, HttpClientTestingModule],
      providers: [
        ApiWorklistService,
        { provide: AuthenticationService, useValue: authenticationServiceMock },
      ],
    });

    service = TestBed.inject(WorklistService);
    apiWorklistService = TestBed.inject(ApiWorklistService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have loadHCMFromWorklist set to false', () => {
      expect(service.loadHCMFromWorklist).toBeFalse();
    });

    it('should have selectedReviewer undefined initially', () => {
      expect(service.selectedReviewer).toBeUndefined();
    });

    it('should have selectedLocation undefined initially', () => {
      expect(service.selectedLocation).toBeUndefined();
    });
  });

  describe('getDefaultReviewer', () => {
    it('should call getSmarTrackWLReviewer on the api service', () => {
      const spy = spyOn(apiWorklistService, 'getSmarTrackWLReviewer').and.returnValue(of({} as any));
      service.getDefaultReviewer();
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('saveWorklistBatch', () => {
    it('should call setSmarTrackWLBatch with correct body structure', () => {
      const spy = spyOn(apiWorklistService, 'setSmarTrackWLBatch').and.returnValue(of(true) as any);

      service.saveWorklistBatch(10, 20, '2026-01-01', 30, [{ id: 1 }]);

      expect(spy).toHaveBeenCalledWith(
        jasmine.objectContaining({
          SelectionVars: {
            AssignedToOID: 20,
            LocationOID: 30,
            ReviewDate: '2026-01-01',
            ReviewedByOID: 10,
          },
          Cases: [{ id: 1 }],
        })
      );
    });
  });

  describe('getColumnSettings', () => {
    it('should call getSmarTrackWLColumnSettings', () => {
      const spy = spyOn(apiWorklistService, 'getSmarTrackWLColumnSettings').and.returnValue(of({} as any));
      service.getColumnSettings();
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('getDefaultColumnSettings', () => {
    it('should call getSmarTrackWLDefaultColumns', () => {
      const spy = spyOn(apiWorklistService, 'getSmarTrackWLDefaultColumns').and.returnValue(of({} as any));
      service.getDefaultColumnSettings();
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('saveColumnSettings', () => {
    it('should call smarTrackWLColDataSet with provided settings', () => {
      const spy = spyOn(apiWorklistService, 'smarTrackWLColDataSet').and.returnValue(of(true) as any);
      const settings = { IncompleteWorklistsOnly: true, Columns: [], SortSettings: [] } as any;
      service.saveColumnSettings(settings);
      expect(spy).toHaveBeenCalledWith(settings);
    });
  });

  describe('getAdmissionHistory', () => {
    it('should call getSmarTrackWLAdmissionHistory with patient and encounter OIDs', () => {
      const spy = spyOn(apiWorklistService, 'getSmarTrackWLAdmissionHistory').and.returnValue(of({} as any));
      service.getAdmissionHistory(100, 200);
      expect(spy).toHaveBeenCalledWith(100, 200);
    });
  });

  describe('getRulesList', () => {
    it('should call getSmarTrackWLRules with correct selection vars', () => {
      const spy = spyOn(apiWorklistService, 'getSmarTrackWLRules').and.returnValue(of({} as any));
      service.getRulesList(1, '2026-01-01', 2, 3);
      expect(spy).toHaveBeenCalledWith(
        jasmine.objectContaining({
          AssignedToOID: 2,
          LocationOID: 3,
          ReviewDate: '2026-01-01',
          ReviewedByOID: 1,
        })
      );
    });
  });

  describe('getRuleDefinition', () => {
    it('should call getSmarTrackRuleDefinition with ruleOID', () => {
      const spy = spyOn(apiWorklistService, 'getSmarTrackRuleDefinition').and.returnValue(of({} as any));
      service.getRuleDefinition(42);
      expect(spy).toHaveBeenCalledWith(42);
    });
  });

  describe('getRulesListWithDef', () => {
    it('should call getSmarTrackWLRulesWithDefinitions with correct selection vars', () => {
      const spy = spyOn(apiWorklistService, 'getSmarTrackWLRulesWithDefinitions').and.returnValue(of({} as any));
      service.getRulesListWithDef(5, '2026-02-15', 6, 7);
      expect(spy).toHaveBeenCalledWith(
        jasmine.objectContaining({
          AssignedToOID: 6,
          LocationOID: 7,
          ReviewDate: '2026-02-15',
          ReviewedByOID: 5,
        })
      );
    });
  });

  describe('getWorklistContent', () => {
    it('should call getSmarTrackWLCases with truthy rules mapped correctly', () => {
      const spy = spyOn(apiWorklistService, 'getSmarTrackWLCases').and.returnValue(of({} as any));
      const rules = [{ OID: 1, Name: 'Rule1', Deselect: false }] as any[];

      service.getWorklistContent(10, 20, '2026-01-01', 30, true, rules, false);

      expect(spy).toHaveBeenCalledWith(
        jasmine.objectContaining({
          SelectionVars: {
            AssignedToOID: 20,
            LocationOID: 30,
            ReviewDate: '2026-01-01',
            ReviewedByOID: 10,
          },
          Rules: { Rules: [{ Name: 'Rule1', OID: 1, Deselect: false }] },
        }),
        true,
        false
      );
    });

    it('should use default saveIncompleteFlag when not provided', () => {
      const spy = spyOn(apiWorklistService, 'getSmarTrackWLCases').and.returnValue(of({} as any));

      service.getWorklistContent(10, 20, '2026-01-01', 30, false, []);

      expect(spy).toHaveBeenCalledWith(jasmine.any(Object), false, false);
    });

    it('should filter out falsy rules', () => {
      const spy = spyOn(apiWorklistService, 'getSmarTrackWLCases').and.returnValue(of({} as any));
      const rules = [null, undefined, { OID: 2, Name: 'ValidRule', Deselect: true }] as any[];

      service.getWorklistContent(1, 1, 'date', 1, true, rules, false);

      const callArgs = spy.calls.mostRecent().args[0] as any;
      expect(callArgs.Rules.Rules.length).toBe(1);
      expect(callArgs.Rules.Rules[0].Name).toBe('ValidRule');
    });

    it('should handle empty rules array', () => {
      const spy = spyOn(apiWorklistService, 'getSmarTrackWLCases').and.returnValue(of({} as any));

      service.getWorklistContent(1, 1, 'date', 1, true, [], false);

      const callArgs = spy.calls.mostRecent().args[0] as any;
      expect(callArgs.Rules.Rules.length).toBe(0);
    });
  });

  describe('getWorklistBatch', () => {
    it('should call getSmarTrackWLBatch with page and workID', () => {
      const spy = spyOn(apiWorklistService, 'getSmarTrackWLBatch').and.returnValue(of({} as any));
      service.getWorklistBatch(99, 3);
      expect(spy).toHaveBeenCalledWith(3, 99);
    });
  });

  describe('checkRule', () => {
    it('should return true when DefaultFunction.Code exists and function is supported', () => {
      authenticationServiceMock.isFunctionSupported.and.returnValue(true);
      const ruleDef = { DefaultFunction: { Code: 'URE' } } as SmarTrackRules;
      expect(service.checkRule(ruleDef)).toBeTrue();
    });

    it('should return false when DefaultFunction.Code exists but function is not supported', () => {
      authenticationServiceMock.isFunctionSupported.and.returnValue(false);
      const ruleDef = { DefaultFunction: { Code: 'URE' } } as SmarTrackRules;
      expect(service.checkRule(ruleDef)).toBeFalse();
    });

    it('should return false when DefaultFunction is undefined', () => {
      const ruleDef = {} as SmarTrackRules;
      expect(service.checkRule(ruleDef)).toBeFalse();
    });

    it('should return false when DefaultFunction.Code is empty', () => {
      const ruleDef = { DefaultFunction: { Code: '' } } as SmarTrackRules;
      expect(service.checkRule(ruleDef)).toBeFalse();
    });

    it('should return false when ruleDef is null', () => {
      expect(service.checkRule(null)).toBeFalse();
    });

    it('should return false when ruleDef is undefined', () => {
      expect(service.checkRule(undefined)).toBeFalse();
    });

    it('should return false and catch error when isFunctionSupported throws', () => {
      authenticationServiceMock.isFunctionSupported.and.throwError('test error');
      const ruleDef = { DefaultFunction: { Code: 'URE' } } as SmarTrackRules;
      expect(service.checkRule(ruleDef)).toBeFalse();
    });
  });

  describe('isHCM', () => {
    beforeEach(() => {
      authenticationServiceMock.isFunctionSupported.and.returnValue(true);
    });

    it('should return true for HCM CONCURRENT REVIEW', () => {
      expect(service.isHCM('HCM Concurrent Review')).toBeTrue();
    });

    it('should return true for HCM CONCURRENT REVIEW ENTRY', () => {
      expect(service.isHCM('HCM Concurrent Review Entry')).toBeTrue();
    });

    it('should return true for HCM SUPPORT ENTRY', () => {
      expect(service.isHCM('HCM Support Entry')).toBeTrue();
    });

    it('should return true for HCM DISCHARGE PLANNING', () => {
      expect(service.isHCM('HCM Discharge Planning')).toBeTrue();
    });

    it('should return false for non-HCM rule name', () => {
      expect(service.isHCM('Some Other Rule')).toBeFalse();
    });

    it('should return false when isFunctionSupported returns false for HCM name', () => {
      authenticationServiceMock.isFunctionSupported.and.returnValue(false);
      expect(service.isHCM('HCM Concurrent Review')).toBeFalse();
    });

    it('should extract name from object with DefaultFunction.Name', () => {
      const ruleObj = { DefaultFunction: { Name: 'HCM Concurrent Review' } };
      expect(service.isHCM(ruleObj)).toBeTrue();
    });

    it('should return false for object with non-HCM DefaultFunction.Name', () => {
      const ruleObj = { DefaultFunction: { Name: 'Other Rule' } };
      expect(service.isHCM(ruleObj)).toBeFalse();
    });

    it('should handle case insensitivity', () => {
      expect(service.isHCM('hcm concurrent review')).toBeTrue();
    });
  });
});
