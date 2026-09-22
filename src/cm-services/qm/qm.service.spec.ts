import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { QMService } from './qm.service';
import {
  Dictionary,
  QMService as ApiQMService,
  QualityManagementExtendedScreenTuple,
  QualityMgmtReview,
  RiskService,
} from 'projects/cm-midas-api';
import { QMEvent } from 'src/cm-model/public-api';
import { of } from 'rxjs';

describe('QMService', () => {
  let service: QMService;
  let apiQMServiceMock: jasmine.SpyObj<ApiQMService>;
  let apiRiskServiceMock: jasmine.SpyObj<RiskService>;

  beforeEach(() => {
    apiQMServiceMock = jasmine.createSpyObj('ApiQMService', [
      'getQualityManagement',
      'getQualityManagementNumber',
      'setQualityManagement',
      'getQualityManagementReview',
      'setQualityManagementReview',
      'getAppropCriteria',
      'validateQualityManagementNumber',
      'episodeHasReviews',
      'getQualityManagementSiteParameter',
      'getDefaultSignificance',
      'getCriticalCare',
      'setCriticalCare',
      'getCriticalCareLockStatus',
    ]);

    apiRiskServiceMock = jasmine.createSpyObj('RiskService', ['deletePatientEpisode']);

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        QMService,
        { provide: ApiQMService, useValue: apiQMServiceMock },
        { provide: RiskService, useValue: apiRiskServiceMock },
      ],
    });

    service = TestBed.inject(QMService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have isSurgeOID set to false', () => {
      expect(service.isSurgeOID).toBeFalse();
    });

    it('should have surgeFlagStatus set to empty string', () => {
      expect(service.surgeFlagStatus).toBe('');
    });

    it('should have IsDefaultPhysServiceAllowed set to false', () => {
      expect(service.IsDefaultPhysServiceAllowed).toBeFalse();
    });

    it('should have isInterQualEnabled set to false', () => {
      expect(service.isInterQualEnabled).toBeFalse();
    });
  });

  describe('getQMEvent', () => {
    it('should call getQualityManagement with encounterOID and episodeOID', () => {
      apiQMServiceMock.getQualityManagement.and.returnValue(of({} as any));
      service.getQMEvent(100, 200);
      expect(apiQMServiceMock.getQualityManagement).toHaveBeenCalledWith(100, 200, undefined);
    });

    it('should pass inquiryMode when provided', () => {
      apiQMServiceMock.getQualityManagement.and.returnValue(of({} as any));
      service.getQMEvent(100, 200, true);
      expect(apiQMServiceMock.getQualityManagement).toHaveBeenCalledWith(100, 200, true);
    });

    it('should pass inquiryMode as false when provided', () => {
      apiQMServiceMock.getQualityManagement.and.returnValue(of({} as any));
      service.getQMEvent(100, 200, false);
      expect(apiQMServiceMock.getQualityManagement).toHaveBeenCalledWith(100, 200, false);
    });
  });

  describe('getQMNumber', () => {
    it('should call getQualityManagementNumber with referenceDate', () => {
      apiQMServiceMock.getQualityManagementNumber.and.returnValue(of({} as any));
      service.getQMNumber('2026-01-15');
      expect(apiQMServiceMock.getQualityManagementNumber).toHaveBeenCalledWith('2026-01-15');
    });
  });

  describe('setQualityManagement', () => {
    it('should call setQualityManagement with the event object', () => {
      const event = { ScreenTuple: {} } as QualityManagementExtendedScreenTuple;
      apiQMServiceMock.setQualityManagement.and.returnValue(of(1) as any);
      service.setQualityManagement(event);
      expect(apiQMServiceMock.setQualityManagement).toHaveBeenCalledWith(event);
    });
  });

  describe('getQMReview', () => {
    it('should call getQualityManagementReview with reviewId', () => {
      apiQMServiceMock.getQualityManagementReview.and.returnValue(of({} as any));
      service.getQMReview(42);
      expect(apiQMServiceMock.getQualityManagementReview).toHaveBeenCalledWith(42, undefined);
    });

    it('should pass inquiryMode when provided', () => {
      apiQMServiceMock.getQualityManagementReview.and.returnValue(of({} as any));
      service.getQMReview(42, true);
      expect(apiQMServiceMock.getQualityManagementReview).toHaveBeenCalledWith(42, true);
    });
  });

  describe('setQMReview', () => {
    it('should call setQualityManagementReview with review object and saveOnly flag', () => {
      const qrObj = { OID: 1 } as QualityMgmtReview;
      apiQMServiceMock.setQualityManagementReview.and.returnValue(of({} as any));
      service.setQMReview(qrObj, 1);
      expect(apiQMServiceMock.setQualityManagementReview).toHaveBeenCalledWith(qrObj, 1);
    });

    it('should call with saveOnly as 0', () => {
      const qrObj = { OID: 2 } as QualityMgmtReview;
      apiQMServiceMock.setQualityManagementReview.and.returnValue(of({} as any));
      service.setQMReview(qrObj, 0);
      expect(apiQMServiceMock.setQualityManagementReview).toHaveBeenCalledWith(qrObj, 0);
    });
  });

  describe('getAppropCriteria', () => {
    it('should call getAppropCriteria with surgOID', () => {
      apiQMServiceMock.getAppropCriteria.and.returnValue(of({} as any));
      service.getAppropCriteria(55);
      expect(apiQMServiceMock.getAppropCriteria).toHaveBeenCalledWith(55);
    });
  });

  describe('deletePatientQmEvent', () => {
    it('should call deletePatientEpisode with correct parameters from qmEvent', () => {
      const qmEvent: QMEvent = {
        PatientOID: 10,
        EncounterOID: 20,
        OID: 30,
        QMNo: 'QM-001',
      } as any;
      apiRiskServiceMock.deletePatientEpisode.and.returnValue(of({} as any));

      service.deletePatientQmEvent(qmEvent);

      expect(apiRiskServiceMock.deletePatientEpisode).toHaveBeenCalledWith(
        10,
        20,
        '30',
        'MIDQ',
        'E',
        'Delete Risk Episode MIDQ(30) Event Number: QM-001'
      );
    });

    it('should convert OID to string', () => {
      const qmEvent: QMEvent = {
        PatientOID: 1,
        EncounterOID: 2,
        OID: 999,
        QMNo: 'QM-999',
      } as any;
      apiRiskServiceMock.deletePatientEpisode.and.returnValue(of({} as any));

      service.deletePatientQmEvent(qmEvent);

      const calledArgs = apiRiskServiceMock.deletePatientEpisode.calls.mostRecent().args;
      expect(calledArgs[2]).toBe('999');
      expect(typeof calledArgs[2]).toBe('string');
    });
  });

  describe('validateQualityManagementNumber', () => {
    it('should call validateQualityManagementNumber with episodeId and qmNumber', () => {
      apiQMServiceMock.validateQualityManagementNumber.and.returnValue(of('valid') as any);
      service.validateQualityManagementNumber(100, 'QM-001');
      expect(apiQMServiceMock.validateQualityManagementNumber).toHaveBeenCalledWith(100, 'QM-001');
    });

    it('should call with undefined qmNumber when not provided', () => {
      apiQMServiceMock.validateQualityManagementNumber.and.returnValue(of('') as any);
      service.validateQualityManagementNumber(100);
      expect(apiQMServiceMock.validateQualityManagementNumber).toHaveBeenCalledWith(100, undefined);
    });
  });

  describe('episodeHasReviews', () => {
    it('should call episodeHasReviews with episodeId', () => {
      apiQMServiceMock.episodeHasReviews.and.returnValue(of(true) as any);
      service.episodeHasReviews(50);
      expect(apiQMServiceMock.episodeHasReviews).toHaveBeenCalledWith(50);
    });
  });

  describe('getSiteParameter', () => {
    it('should call getQualityManagementSiteParameter', () => {
      apiQMServiceMock.getQualityManagementSiteParameter.and.returnValue(of({} as any));
      service.getSiteParameter();
      expect(apiQMServiceMock.getQualityManagementSiteParameter).toHaveBeenCalled();
    });
  });

  describe('getDefaultSignificance', () => {
    it('should call getDefaultSignificance with dictionary and outcomeOID', () => {
      const dictionary = { OID: 1 } as any as Dictionary;
      apiQMServiceMock.getDefaultSignificance.and.returnValue(of({} as any));
      service.getDefaultSignificance(dictionary, 42);
      expect(apiQMServiceMock.getDefaultSignificance).toHaveBeenCalledWith(dictionary, 42);
    });
  });
  // ===========================================================================
  // Critical Care (CE / CI) — 7.9-QM-CriticalCare
  // ===========================================================================

  describe('getCriticalCare', () => {
    // CriticalCareGet is EPISODE-keyed (ServerFactory.vb:2071 CriticalCareGet(EncOID, EpOID, …)), unlike
    // BloodGet / OBGet which resolve from the encounter alone — so BOTH OIDs must go out.
    it('should call getCriticalCare with the encounterOID, the episodeOID and inquiryMode', () => {
      apiQMServiceMock.getCriticalCare.and.returnValue(of({} as any));
      service.getCriticalCare(100, 500, false);
      expect(apiQMServiceMock.getCriticalCare).toHaveBeenCalledWith(100, 500, false);
    });

    it('should pass inquiryMode true through for an inquiry launch', () => {
      apiQMServiceMock.getCriticalCare.and.returnValue(of({} as any));
      service.getCriticalCare(100, 500, true);
      expect(apiQMServiceMock.getCriticalCare).toHaveBeenCalledWith(100, 500, true);
    });

    // A new episode has no OID yet; the server allocates it on save.
    it('should pass an episodeOID of 0 through for a new episode', () => {
      apiQMServiceMock.getCriticalCare.and.returnValue(of({} as any));
      service.getCriticalCare(100, 0, false);
      expect(apiQMServiceMock.getCriticalCare).toHaveBeenCalledWith(100, 0, false);
    });

    it('should return the Observable from the generated client unchanged', () => {
      const mockObs = of({ Data: { OID: 500 } } as any);
      apiQMServiceMock.getCriticalCare.and.returnValue(mockObs);
      expect(service.getCriticalCare(100, 500, false)).toBe(mockObs);
    });
  });

  describe('setCriticalCare', () => {
    it('should call setCriticalCare with the tuple', () => {
      const tuple = { Data: { OID: 0 }, ExtScreenData: {} } as any;
      apiQMServiceMock.setCriticalCare.and.returnValue(of(500 as any));
      service.setCriticalCare(tuple);
      expect(apiQMServiceMock.setCriticalCare).toHaveBeenCalledWith(tuple);
    });

    // The return value is the OID of the saved episode, and the CALLER must adopt it — dropping it makes
    // the next Save post a duplicate record (CriticalCare.vb:1320).
    it('should return the Observable carrying the saved episode OID', () => {
      const mockObs = of(777 as any);
      apiQMServiceMock.setCriticalCare.and.returnValue(mockObs);
      expect(service.setCriticalCare({} as any)).toBe(mockObs);
    });
  });

  describe('getCriticalCareLockStatus', () => {
    // D-16 change 3 — the encounter/episode-resolving MIDCC lock endpoint. Two path params, not one,
    // because the record is episode-keyed. CF-024: the generic lockCheck would name the wrong record.
    it('should call getCriticalCareLockStatus with BOTH OIDs', () => {
      apiQMServiceMock.getCriticalCareLockStatus.and.returnValue(of({} as any));
      service.getCriticalCareLockStatus(100, 500);
      expect(apiQMServiceMock.getCriticalCareLockStatus).toHaveBeenCalledWith(100, 500);
    });

    it('should pass an episodeOID of 0 through for a new episode', () => {
      apiQMServiceMock.getCriticalCareLockStatus.and.returnValue(of({} as any));
      service.getCriticalCareLockStatus(100, 0);
      expect(apiQMServiceMock.getCriticalCareLockStatus).toHaveBeenCalledWith(100, 0);
    });

    it('should return the Observable from the generated client unchanged', () => {
      const mockObs = of({ Result: 'Not Locked' } as any);
      apiQMServiceMock.getCriticalCareLockStatus.and.returnValue(mockObs);
      expect(service.getCriticalCareLockStatus(100, 500)).toBe(mockObs);
    });
  });
});
