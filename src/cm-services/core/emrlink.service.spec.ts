import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { of } from 'rxjs';
import { EMRLinkService } from './emrlink.service';
import { CoreService as ApiCoreService } from 'projects/cm-midas-api';

describe('EMRLinkService', () => {
  let service: EMRLinkService;

  /**
   * Creates a fresh TestBed + service instance for each scenario.
   * @param queryParams  - URL query string values to simulate
   * @param emrLinking   - Response for 'ENABLE EMR LINKING'            (default 'N')
   * @param facDate      - Response for 'ENABLE EMR LINKING FACILITY/EVENT DATE' (default 'N')
   * @param patLookup    - Response for 'ENABLE EMR LINKING PAT LOOKUP'  (default 'N')
   * @param patVerif     - Response for 'ENABLE EMR LINKING PAT VERIFICATION BYPASS' (default 'N')
   */
  function buildService(
    queryParams: Record<string, string | null> = {},
    emrLinking = 'N',
    facDate = 'N',
    patLookup = 'N',
    patVerif = 'N'
  ): EMRLinkService {
    const paramMap: Record<string, string> = {
      'ENABLE EMR LINKING': emrLinking,
      'ENABLE EMR LINKING FACILITY/EVENT DATE': facDate,
      'ENABLE EMR LINKING PAT LOOKUP': patLookup,
      'ENABLE EMR LINKING PAT VERIFICATION BYPASS': patVerif,
    };

    const apiMock = jasmine.createSpyObj<ApiCoreService>('ApiCoreService', ['getSiteParameter']);
    apiMock.getSiteParameter.and.callFake(((param: string) => of(paramMap[param] ?? 'N')) as any);

    const routeMock = {
      snapshot: {
        queryParamMap: { get: (key: string) => queryParams[key] ?? null },
      },
    };

    TestBed.configureTestingModule({
      providers: [
        EMRLinkService,
        { provide: ActivatedRoute, useValue: routeMock },
        { provide: Router, useValue: {} },
        { provide: ApiCoreService, useValue: apiMock },
      ],
    });

    return TestBed.inject(EMRLinkService);
  }

  // ─── INITIAL STATE ───────────────────────────────────────────────────────────

  describe('INITIAL STATE — ENABLE EMR LINKING = N', () => {
    beforeEach(() => {
      service = buildService();
    });

    it('should be created', () => {
      expect(service).toBeTruthy();
    });

    it('should default originalSource to false', () => {
      expect(service.originalSource).toBeFalse();
    });

    it('should default isReady to false', () => {
      expect(service.isReady.getValue()).toBeFalse();
    });

    it('should default all siteParameters to false', () => {
      expect(service.siteParameters.EnableEMRLinking).toBeFalse();
      expect(service.siteParameters.EnableEMRLinkingFacilityEventDate).toBeFalse();
      expect(service.siteParameters.EnableEMRLinkingFormID).toBeFalse();
      expect(service.siteParameters.EnableEMRLinkingPatLookup).toBeFalse();
      expect(service.siteParameters.EnableEMRLinkingPatVerificationBypass).toBeFalse();
    });

    it('should default all bypassOptions to false', () => {
      expect(service.bypassOptions.facilityEventDateLookup).toBeFalse();
      expect(service.bypassOptions.encounterLookup).toBeFalse();
      expect(service.bypassOptions.encounterSelect).toBeFalse();
    });

    it('should have null urlParameters when no query params provided', () => {
      expect(service.urlParameters.InternalID).toBeNull();
      expect(service.urlParameters.FacilityOID).toBeNull();
      expect(service.urlParameters.FacilityName).toBeNull();
      expect(service.urlParameters.IDNumber).toBeNull();
      expect(service.urlParameters.LastName).toBeNull();
      expect(service.urlParameters.FirstName).toBeNull();
    });

    it('should NOT set isReady to true when EMR linking is disabled', () => {
      expect(service.isReady.getValue()).toBeFalse();
    });
  });

  // ─── loadParameters — TOP-LEVEL ENABLE EMR LINKING ───────────────────────────

  describe('loadParameters — ENABLE EMR LINKING = Y, all nested = N', () => {
    beforeEach(() => {
      service = buildService({}, 'Y', 'N', 'N', 'N');
    });

    it('should set EnableEMRLinking to true', () => {
      expect(service.siteParameters.EnableEMRLinking).toBeTrue();
    });

    it('should set isReady to true after all nested calls complete', () => {
      expect(service.isReady.getValue()).toBeTrue();
    });

    it('should NOT set EnableEMRLinkingFacilityEventDate', () => {
      expect(service.siteParameters.EnableEMRLinkingFacilityEventDate).toBeFalse();
    });

    it('should NOT set EnableEMRLinkingPatLookup', () => {
      expect(service.siteParameters.EnableEMRLinkingPatLookup).toBeFalse();
    });

    it('should NOT set EnableEMRLinkingPatVerificationBypass', () => {
      expect(service.siteParameters.EnableEMRLinkingPatVerificationBypass).toBeFalse();
    });

    it('should NOT set any bypass options', () => {
      expect(service.bypassOptions.facilityEventDateLookup).toBeFalse();
      expect(service.bypassOptions.encounterLookup).toBeFalse();
      expect(service.bypassOptions.encounterSelect).toBeFalse();
    });
  });

  // ─── loadParameters — FACILITY/EVENT DATE parameter ──────────────────────────

  describe('loadParameters — FacilityEventDate = Y with FacilityName in URL', () => {
    beforeEach(() => {
      service = buildService({ FacilityName: 'TestHospital' }, 'Y', 'Y', 'N', 'N');
    });

    it('should set EnableEMRLinkingFacilityEventDate to true', () => {
      expect(service.siteParameters.EnableEMRLinkingFacilityEventDate).toBeTrue();
    });

    it('should set facilityEventDateLookup bypass to true', () => {
      expect(service.bypassOptions.facilityEventDateLookup).toBeTrue();
    });
  });

  describe('loadParameters — FacilityEventDate = Y without FacilityName in URL', () => {
    beforeEach(() => {
      service = buildService({}, 'Y', 'Y', 'N', 'N');
    });

    it('should set EnableEMRLinkingFacilityEventDate to true', () => {
      expect(service.siteParameters.EnableEMRLinkingFacilityEventDate).toBeTrue();
    });

    it('should NOT set facilityEventDateLookup bypass', () => {
      expect(service.bypassOptions.facilityEventDateLookup).toBeFalse();
    });
  });

  // ─── loadParameters — PAT LOOKUP parameter ───────────────────────────────────

  describe('loadParameters — PatLookup = Y with IDNumber in URL', () => {
    beforeEach(() => {
      service = buildService({ IDNumber: '12345' }, 'Y', 'N', 'Y', 'N');
    });

    it('should set EnableEMRLinkingPatLookup to true', () => {
      expect(service.siteParameters.EnableEMRLinkingPatLookup).toBeTrue();
    });

    it('should set encounterLookup bypass to true', () => {
      expect(service.bypassOptions.encounterLookup).toBeTrue();
    });
  });

  describe('loadParameters — PatLookup = Y with LastName + FirstName in URL', () => {
    beforeEach(() => {
      service = buildService({ LastName: 'Smith', FirstName: 'John' }, 'Y', 'N', 'Y', 'N');
    });

    it('should set encounterLookup bypass to true', () => {
      expect(service.bypassOptions.encounterLookup).toBeTrue();
    });
  });

  describe('loadParameters — PatLookup = Y with only LastName (no FirstName)', () => {
    beforeEach(() => {
      service = buildService({ LastName: 'Smith' }, 'Y', 'N', 'Y', 'N');
    });

    it('should NOT set encounterLookup bypass', () => {
      expect(service.bypassOptions.encounterLookup).toBeFalse();
    });
  });

  describe('loadParameters — PatLookup = Y with no patient identifiers', () => {
    beforeEach(() => {
      service = buildService({}, 'Y', 'N', 'Y', 'N');
    });

    it('should NOT set encounterLookup bypass', () => {
      expect(service.bypassOptions.encounterLookup).toBeFalse();
    });
  });

  // ─── loadParameters — PAT VERIFICATION BYPASS parameter ──────────────────────

  describe('loadParameters — PatVerificationBypass = Y with FacilityName in URL', () => {
    beforeEach(() => {
      service = buildService({ FacilityName: 'HospA' }, 'Y', 'N', 'N', 'Y');
    });

    it('should set EnableEMRLinkingPatVerificationBypass to true', () => {
      expect(service.siteParameters.EnableEMRLinkingPatVerificationBypass).toBeTrue();
    });

    it('should set encounterSelect bypass to true', () => {
      expect(service.bypassOptions.encounterSelect).toBeTrue();
    });
  });

  describe('loadParameters — PatVerificationBypass = Y with IDNumber in URL', () => {
    beforeEach(() => {
      service = buildService({ IDNumber: '99' }, 'Y', 'N', 'N', 'Y');
    });

    it('should set encounterSelect bypass to true', () => {
      expect(service.bypassOptions.encounterSelect).toBeTrue();
    });
  });

  describe('loadParameters — PatVerificationBypass = Y with LastName + FirstName in URL', () => {
    beforeEach(() => {
      service = buildService({ LastName: 'Doe', FirstName: 'Jane' }, 'Y', 'N', 'N', 'Y');
    });

    it('should set encounterSelect bypass to true', () => {
      expect(service.bypassOptions.encounterSelect).toBeTrue();
    });
  });

  describe('loadParameters — PatVerificationBypass = Y with only LastName (no FirstName)', () => {
    beforeEach(() => {
      service = buildService({ LastName: 'Doe' }, 'Y', 'N', 'N', 'Y');
    });

    it('should NOT set encounterSelect bypass', () => {
      expect(service.bypassOptions.encounterSelect).toBeFalse();
    });
  });

  describe('loadParameters — PatVerificationBypass = Y with no qualifying URL params', () => {
    beforeEach(() => {
      service = buildService({}, 'Y', 'N', 'N', 'Y');
    });

    it('should NOT set encounterSelect bypass', () => {
      expect(service.bypassOptions.encounterSelect).toBeFalse();
    });
  });

  // ─── loadURLParameters — originalSource branches ─────────────────────────────

  describe('loadURLParameters — originalSource = true when IDNumber present', () => {
    beforeEach(() => {
      service = buildService({ IDNumber: '42' });
    });

    it('should set originalSource to true', () => {
      expect(service.originalSource).toBeTrue();
    });
  });

  describe('loadURLParameters — originalSource = true when FacilityName present', () => {
    beforeEach(() => {
      service = buildService({ FacilityName: 'Hosp' });
    });

    it('should set originalSource to true', () => {
      expect(service.originalSource).toBeTrue();
    });
  });

  describe('loadURLParameters — originalSource = true when LastName + FirstName present', () => {
    beforeEach(() => {
      service = buildService({ LastName: 'A', FirstName: 'B' });
    });

    it('should set originalSource to true', () => {
      expect(service.originalSource).toBeTrue();
    });
  });

  describe('loadURLParameters — originalSource stays false with only LastName (no FirstName)', () => {
    beforeEach(() => {
      service = buildService({ LastName: 'A' });
    });

    it('should NOT set originalSource to true', () => {
      expect(service.originalSource).toBeFalse();
    });
  });

  describe('loadURLParameters — originalSource stays false with no qualifying params', () => {
    beforeEach(() => {
      service = buildService({});
    });

    it('should keep originalSource false', () => {
      expect(service.originalSource).toBeFalse();
    });
  });

  describe('loadURLParameters — all query param values loaded correctly', () => {
    beforeEach(() => {
      service = buildService({
        InternalID: 'id1',
        FacilityOID: 'foid1',
        FacilityName: 'Hosp1',
        IDNumber: 'id123',
        LastName: 'Jones',
        FirstName: 'Alice',
      });
    });

    it('should load all URL parameters from query string', () => {
      expect(service.urlParameters.InternalID).toBe('id1');
      expect(service.urlParameters.FacilityOID).toBe('foid1');
      expect(service.urlParameters.FacilityName).toBe('Hosp1');
      expect(service.urlParameters.IDNumber).toBe('id123');
      expect(service.urlParameters.LastName).toBe('Jones');
      expect(service.urlParameters.FirstName).toBe('Alice');
    });
  });

  // ─── resetParameters ─────────────────────────────────────────────────────────

  describe('resetParameters', () => {
    beforeEach(() => {
      service = buildService(
        { IDNumber: '42', FacilityName: 'Hosp', FacilityOID: '1', LastName: 'X', FirstName: 'Y', InternalID: 'Z' },
        'Y', 'Y', 'Y', 'Y'
      );
    });

    it('should reset all siteParameters to false', () => {
      service.resetParameters();

      expect(service.siteParameters.EnableEMRLinking).toBeFalse();
      expect(service.siteParameters.EnableEMRLinkingFacilityEventDate).toBeFalse();
      expect(service.siteParameters.EnableEMRLinkingFormID).toBeFalse();
      expect(service.siteParameters.EnableEMRLinkingPatLookup).toBeFalse();
      expect(service.siteParameters.EnableEMRLinkingPatVerificationBypass).toBeFalse();
    });

    it('should reset all urlParameters to empty string', () => {
      service.resetParameters();

      expect(service.urlParameters.InternalID).toBe('');
      expect(service.urlParameters.FacilityOID).toBe('');
      expect(service.urlParameters.FacilityName).toBe('');
      expect(service.urlParameters.IDNumber).toBe('');
      expect(service.urlParameters.LastName).toBe('');
      expect(service.urlParameters.FirstName).toBe('');
    });

    it('should reset all bypassOptions to false', () => {
      service.resetParameters();

      expect(service.bypassOptions.facilityEventDateLookup).toBeFalse();
      expect(service.bypassOptions.encounterLookup).toBeFalse();
      expect(service.bypassOptions.encounterSelect).toBeFalse();
    });

    it('should reset originalSource to false', () => {
      service.resetParameters();

      expect(service.originalSource).toBeFalse();
    });

    it('should not affect isReady observable', () => {
      const readyBefore = service.isReady.getValue();
      service.resetParameters();
      expect(service.isReady.getValue()).toBe(readyBefore);
    });
  });

  // ─── isReady observable ───────────────────────────────────────────────────────

  describe('isReady observable', () => {
    describe('when ENABLE EMR LINKING = N', () => {
      beforeEach(() => {
        service = buildService({}, 'N');
      });

      it('should NOT emit true', () => {
        expect(service.isReady.getValue()).toBeFalse();
      });
    });

    describe('when ENABLE EMR LINKING = Y', () => {
      beforeEach(() => {
        service = buildService({}, 'Y', 'N', 'N', 'N');
      });

      it('should emit true after all nested getSiteParameter calls complete', () => {
        expect(service.isReady.getValue()).toBeTrue();
      });
    });
  });
});
