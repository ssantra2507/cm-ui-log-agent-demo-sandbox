import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { RiskService } from 'projects/cm-midas-api';
import { ClaimsMgmtService } from './claims-mgmt.service';

describe('ClaimsMgmtService', () => {
  let service: ClaimsMgmtService;

  const mockApiRiskService = {
    getClaimsManagement: jasmine.createSpy('getClaimsManagement').and.returnValue(of({ Data: {}, ExtScreenData: null })),
    setClaimsManagement: jasmine.createSpy('setClaimsManagement').and.returnValue(of(1)),
    getClaimsManagementNextNumber: jasmine.createSpy('getClaimsManagementNextNumber').and.returnValue(of('C-100')),
    getClaimsManagementClaimNumber: jasmine.createSpy('getClaimsManagementClaimNumber').and.returnValue(of('C-200')),
    isClaimsManagementClaimNumberUnique: jasmine.createSpy('isClaimsManagementClaimNumberUnique').and.returnValue(of(true)),
    setClaimsManagementWorkersComp: jasmine.createSpy('setClaimsManagementWorkersComp').and.returnValue(of(5)),
    isClaimsManagementSameAsLastUpdated: jasmine.createSpy('isClaimsManagementSameAsLastUpdated').and.returnValue(of(true)),
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ClaimsMgmtService, { provide: RiskService, useValue: mockApiRiskService }],
    });
    service = TestBed.inject(ClaimsMgmtService);
    Object.values(mockApiRiskService).forEach((spy) => (spy as jasmine.Spy).calls.reset());
    // Restore default (unique = true) return value in case a prior test overrode it with of(false).
    mockApiRiskService.isClaimsManagementClaimNumberUnique.and.returnValue(of(true));
    // Restore default (same updater = true) in case a prior test overrode it with of(false).
    mockApiRiskService.isClaimsManagementSameAsLastUpdated.and.returnValue(of(true));
  });

  it('should create', () => {
    expect(service).toBeTruthy();
  });

  describe('getClaims', () => {
    // functionCode === 'CMI' must map to inquiryMode = true (read-only claims inquiry)
    it('should pass inquiryMode = true when functionCode is CMI', () => {
      service.getClaims(1, 2, 'CMI' as any, '0');
      expect(mockApiRiskService.getClaimsManagement).toHaveBeenCalledWith(1, 2, '0', true);
    });

    // functionCode !== 'CMI' (e.g. CME entry code) must map to inquiryMode = false
    it('should pass inquiryMode = false when functionCode is not CMI', () => {
      service.getClaims(1, 2, 'CME' as any, '0');
      expect(mockApiRiskService.getClaimsManagement).toHaveBeenCalledWith(1, 2, '0', false);
    });

    it('should forward the encounter/episode/nonPatientName params through to the api service', () => {
      service.getClaims(10, 20, 'CME' as any, 'John Doe');
      expect(mockApiRiskService.getClaimsManagement).toHaveBeenCalledWith(10, 20, 'John Doe', false);
    });

    it('should return the observable emitted by the api service', (done) => {
      service.getClaims(1, 2, 'CME' as any, '0').subscribe((result) => {
        expect(result).toEqual({ Data: {}, ExtScreenData: null });
        done();
      });
    });
  });

  describe('saveClaims', () => {
    // saveOnly flag (0 = save & close, 1 = save) must be forwarded unchanged to the api payload
    it('should wrap claims + extScreenData + saveOnly into the ExtendedScreenTuple payload', () => {
      const claims = { OID: 5 } as any;
      const extScreen = { RootField: {} } as any;
      service.saveClaims(claims, extScreen, 1);
      expect(mockApiRiskService.setClaimsManagement).toHaveBeenCalledWith({
        Data: claims,
        ExtScreenData: extScreen,
        SaveOnly: 1,
      });
    });

    it('should pass saveOnly = 0 through unchanged (save & close case)', () => {
      const claims = { OID: 5 } as any;
      service.saveClaims(claims, null, 0);
      expect(mockApiRiskService.setClaimsManagement).toHaveBeenCalledWith({
        Data: claims,
        ExtScreenData: null,
        SaveOnly: 0,
      });
    });

    it('should return the OID emitted by the api service', (done) => {
      service.saveClaims({} as any, null, 1).subscribe((oid) => {
        expect(oid).toBe(1);
        done();
      });
    });
  });

  describe('getNextClaimNumber', () => {
    // auto-generates the next claim number from the entered date (used by generateClaimNumber())
    it('should delegate to the api getClaimsManagementNextNumber with the supplied date', () => {
      service.getNextClaimNumber('01/01/2026');
      expect(mockApiRiskService.getClaimsManagementNextNumber).toHaveBeenCalledWith('01/01/2026');
    });

    it('should return the claim number emitted by the api service', (done) => {
      service.getNextClaimNumber('01/01/2026').subscribe((claimNo) => {
        expect(claimNo).toBe('C-100');
        done();
      });
    });
  });

  describe('getExistingClaimNumber', () => {
    it('should delegate to the api getClaimsManagementClaimNumber with the episode OID', () => {
      service.getExistingClaimNumber(42);
      expect(mockApiRiskService.getClaimsManagementClaimNumber).toHaveBeenCalledWith(42);
    });

    it('should return the claim number emitted by the api service', (done) => {
      service.getExistingClaimNumber(42).subscribe((claimNo) => {
        expect(claimNo).toBe('C-200');
        done();
      });
    });
  });

  describe('isClaimNumberUnique', () => {
    // used before save to prevent duplicate claim numbers across episodes
    it('should delegate to the api isClaimsManagementClaimNumberUnique with episodeOID + claimNumber', () => {
      service.isClaimNumberUnique(7, 'C-999');
      expect(mockApiRiskService.isClaimsManagementClaimNumberUnique).toHaveBeenCalledWith(7, 'C-999');
    });

    it('should return true when the claim number is unique', (done) => {
      service.isClaimNumberUnique(7, 'C-999').subscribe((unique) => {
        expect(unique).toBeTrue();
        done();
      });
    });

    it('should return false when the claim number is a duplicate', (done) => {
      mockApiRiskService.isClaimsManagementClaimNumberUnique.and.returnValue(of(false));
      service.isClaimNumberUnique(7, 'C-999').subscribe((unique) => {
        expect(unique).toBeFalse();
        done();
      });
    });
  });

  describe('linkWorkersComp', () => {
    // Workers Comp linking is driven by traverse navigation, not a UI button, but the wrapper must still forward params correctly
    it('should delegate to the api setClaimsManagementWorkersComp with episodeOID + workersCompOID', () => {
      service.linkWorkersComp(3, 9);
      expect(mockApiRiskService.setClaimsManagementWorkersComp).toHaveBeenCalledWith(3, 9);
    });

    it('should return the linked OID emitted by the api service', (done) => {
      service.linkWorkersComp(3, 9).subscribe((oid) => {
        expect(oid).toBe(5);
        done();
      });
    });
  });

  // backs WorkersComp.vb's HasEpisodeAccessToClaims EntryView gate: was this user the last one to
  // update the claim episode
  describe('isSameAsLastUpdated', () => {
    it('should delegate to the api isClaimsManagementSameAsLastUpdated with the episode OID', () => {
      service.isSameAsLastUpdated(42);
      expect(mockApiRiskService.isClaimsManagementSameAsLastUpdated).toHaveBeenCalledWith(42);
    });

    it('should return true when this user is the last updater', (done) => {
      service.isSameAsLastUpdated(42).subscribe((sameUser) => {
        expect(sameUser).toBeTrue();
        done();
      });
    });

    it('should return false when this user is not the last updater', (done) => {
      mockApiRiskService.isClaimsManagementSameAsLastUpdated.and.returnValue(of(false));
      service.isSameAsLastUpdated(42).subscribe((sameUser) => {
        expect(sameUser).toBeFalse();
        done();
      });
    });
  });
});
