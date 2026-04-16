import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { RiskEventService } from './risk-event.service';
import { RiskService } from 'projects/cm-midas-api';
import { of } from 'rxjs';
import { NonPatientDeleteModules } from 'src/cm-model/patient-relations';
import { RiskEvent } from 'src/cm-model/risk-event';

describe('RiskEventService', () => {
  let service: RiskEventService;
  let httpMock: HttpTestingController;

  const apiRiskServiceMock = {
    getRiskManagement: jasmine.createSpy('getRiskManagement').and.returnValue(of({})),
    setRiskManagement: jasmine.createSpy('setRiskManagement').and.returnValue(of(1)),
    getRiskManagementNumber: jasmine.createSpy('getRiskManagementNumber').and.returnValue(of('INC-001')),
    isRiskManagementIncidentUnique: jasmine.createSpy('isRiskManagementIncidentUnique').and.returnValue(of(true)),
    deletePatientEpisode: jasmine.createSpy('deletePatientEpisode').and.returnValue(of('deleted')),
    deleteNotPatientEpisode: jasmine.createSpy('deleteNotPatientEpisode').and.returnValue(of('deleted')),
    getRiskQMLink: jasmine.createSpy('getRiskQMLink').and.returnValue(of({})),
  };

  beforeEach(() => {
    // Reset all spies before each test
    Object.values(apiRiskServiceMock).forEach(spy => spy.calls.reset());

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        RiskEventService,
        { provide: RiskService, useValue: apiRiskServiceMock },
      ],
    });

    service = TestBed.inject(RiskEventService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  // ── INITIAL STATE ──────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });

    it('should initialize notifyFromQM as EventEmitter', () => {
      expect(service.notifyFromQM).toBeDefined();
    });

    it('should initialize notifyQMComments as EventEmitter', () => {
      expect(service.notifyQMComments).toBeDefined();
    });

    it('should initialize qmEventFromRiskCreated with false', (done) => {
      service.qmEventFromRiskCreated.subscribe(value => {
        expect(value).toBeFalse();
        done();
      });
    });

    it('should initialize sendRiskToCompliance with false', (done) => {
      service.sendRiskToCompliance.subscribe(value => {
        expect(value).toBeFalse();
        done();
      });
    });
  });

  // ── BEHAVIORSUBJECT GETTERS / SETTERS ──────────────────────────────

  describe('getCopyRiskToCompliance / setCopyRiskToCompliance', () => {
    it('should return observable from sendRiskToCompliance', (done) => {
      service.getCopyRiskToCompliance().subscribe(value => {
        expect(value).toBeFalse();
        done();
      });
    });

    it('should emit true when setCopyRiskToCompliance is called with true', (done) => {
      service.setCopyRiskToCompliance(true);
      service.getCopyRiskToCompliance().subscribe(value => {
        expect(value).toBeTrue();
        done();
      });
    });

    it('should emit false when setCopyRiskToCompliance is called with false', (done) => {
      service.setCopyRiskToCompliance(true);
      service.setCopyRiskToCompliance(false);
      service.getCopyRiskToCompliance().subscribe(value => {
        expect(value).toBeFalse();
        done();
      });
    });
  });

  describe('getQmEventFromRiskCreated / setQmEventFromRiskCreated', () => {
    it('should return observable from qmEventFromRiskCreated', (done) => {
      service.getQmEventFromRiskCreated().subscribe(value => {
        expect(value).toBeFalse();
        done();
      });
    });

    it('should emit true when setQmEventFromRiskCreated is called with true', (done) => {
      service.setQmEventFromRiskCreated(true);
      service.getQmEventFromRiskCreated().subscribe(value => {
        expect(value).toBeTrue();
        done();
      });
    });
  });

  // ── EVENT EMITTERS ─────────────────────────────────────────────────

  describe('notifyQM', () => {
    it('should emit true via notifyFromQM', (done) => {
      service.notifyFromQM.subscribe((value: boolean) => {
        expect(value).toBeTrue();
        done();
      });
      service.notifyQM(true);
    });

    it('should emit false via notifyFromQM', (done) => {
      service.notifyFromQM.subscribe((value: boolean) => {
        expect(value).toBeFalse();
        done();
      });
      service.notifyQM(false);
    });
  });

  describe('notifyRiskQMComments', () => {
    it('should emit true when a non-empty string is passed', (done) => {
      service.notifyQMComments.subscribe((value: boolean) => {
        expect(value).toBeTrue();
        done();
      });
      service.notifyRiskQMComments('some comments');
    });

    it('should emit false when an empty string is passed', (done) => {
      service.notifyQMComments.subscribe((value: boolean) => {
        expect(value).toBeFalse();
        done();
      });
      service.notifyRiskQMComments('');
    });

    it('should emit false when null is passed', (done) => {
      service.notifyQMComments.subscribe((value: boolean) => {
        expect(value).toBeFalse();
        done();
      });
      service.notifyRiskQMComments(null);
    });
  });

  // ── PUBLIC METHODS ─────────────────────────────────────────────────

  describe('getRiskEvent', () => {
    it('should call apiRiskService.getRiskManagement with inquiryMode true when functionCode is RI', () => {
      service.getRiskEvent(100, 200, 'RI', 'John Doe');
      expect(apiRiskServiceMock.getRiskManagement).toHaveBeenCalledWith(200, 100, 'John Doe', true);
    });

    it('should call apiRiskService.getRiskManagement with inquiryMode false when functionCode is not RI', () => {
      service.getRiskEvent(100, 200, 'RE' as any, 'Jane Doe');
      expect(apiRiskServiceMock.getRiskManagement).toHaveBeenCalledWith(200, 100, 'Jane Doe', false);
    });

    it('should pass empty string for nonPatientName when provided', () => {
      service.getRiskEvent(1, 2, 'RI', '');
      expect(apiRiskServiceMock.getRiskManagement).toHaveBeenCalledWith(2, 1, '', true);
    });
  });

  describe('saveRiskEvent', () => {
    it('should call apiRiskService.setRiskManagement with correct payload', () => {
      const riskEvent = { EventNo: '123' } as any;
      const extScreenData = { Fields: [] } as any;
      const saveOnly = 1;

      service.saveRiskEvent(riskEvent, extScreenData, saveOnly);

      expect(apiRiskServiceMock.setRiskManagement).toHaveBeenCalledWith({
        Data: riskEvent,
        ExtScreenData: extScreenData,
        SaveOnly: saveOnly,
      });
    });

    it('should call apiRiskService.setRiskManagement with null extScreenData', () => {
      const riskEvent = {} as any;
      service.saveRiskEvent(riskEvent, null, 0);

      expect(apiRiskServiceMock.setRiskManagement).toHaveBeenCalledWith({
        Data: riskEvent,
        ExtScreenData: null,
        SaveOnly: 0,
      });
    });
  });

  describe('createIncident', () => {
    it('should call apiRiskService.getRiskManagementNumber with the incident date', () => {
      service.createIncident('04/07/2026');
      expect(apiRiskServiceMock.getRiskManagementNumber).toHaveBeenCalledWith('04/07/2026');
    });
  });

  describe('isRiskManagementIncidentUnique', () => {
    it('should call apiRiskService.isRiskManagementIncidentUnique with correct params', () => {
      service.isRiskManagementIncidentUnique(123, 'INC-001');
      expect(apiRiskServiceMock.isRiskManagementIncidentUnique).toHaveBeenCalledWith(123, 'INC-001');
    });
  });

  describe('getRiskQMLink', () => {
    it('should call apiRiskService.getRiskQMLink with eventTypeOID and outcomeOID', () => {
      service.getRiskQMLink(10, 20);
      expect(apiRiskServiceMock.getRiskQMLink).toHaveBeenCalledWith(10, 20);
    });
  });

  // ── DELETE METHODS ─────────────────────────────────────────────────

  describe('deleteEpisode', () => {
    const mockRiskEvent: RiskEvent = {
      PatientOID: 1,
      EncounterOID: 2,
      OID: 3,
      EventNo: 'EVT-001',
      NonPTName: 'Non Patient Name',
    } as any;

    it('should call deleteNonPatientEpisode when isNonPatient is true', () => {
      service.deleteEpisode(mockRiskEvent, true);

      expect(apiRiskServiceMock.deleteNotPatientEpisode).toHaveBeenCalledWith(
        mockRiskEvent.OID,
        NonPatientDeleteModules.Risk,
        '',
        mockRiskEvent.NonPTName,
        'NPDEL'
      );
      expect(apiRiskServiceMock.deletePatientEpisode).not.toHaveBeenCalled();
    });

    it('should call deletePatientEpisode when isNonPatient is false', () => {
      service.deleteEpisode(mockRiskEvent, false);

      expect(apiRiskServiceMock.deletePatientEpisode).toHaveBeenCalledWith(
        mockRiskEvent.PatientOID,
        mockRiskEvent.EncounterOID,
        String(mockRiskEvent.OID),
        'MIDRSK',
        'E',
        `Delete Risk Episode MIDRSK(${mockRiskEvent.OID}) Event Number: ${mockRiskEvent.EventNo}`
      );
      expect(apiRiskServiceMock.deleteNotPatientEpisode).not.toHaveBeenCalled();
    });
  });

  describe('deleteNonPatientEpisode', () => {
    it('should call apiRiskService.deleteNotPatientEpisode with correct params', () => {
      service.deleteNonPatientEpisode(NonPatientDeleteModules.Risk, 456, 'Test Name');

      expect(apiRiskServiceMock.deleteNotPatientEpisode).toHaveBeenCalledWith(
        456,
        NonPatientDeleteModules.Risk,
        '',
        'Test Name',
        'NPDEL'
      );
    });

    it('should work with different NonPatientDeleteModules', () => {
      service.deleteNonPatientEpisode(NonPatientDeleteModules.Claims, 789, 'Another Name');

      expect(apiRiskServiceMock.deleteNotPatientEpisode).toHaveBeenCalledWith(
        789,
        NonPatientDeleteModules.Claims,
        '',
        'Another Name',
        'NPDEL'
      );
    });
  });
});
