import { TestBed } from '@angular/core/testing';
import { PatientRelationsService } from './patient-relations.service';
import { RiskService, PatientRelations, UserFormForm, MidasFunctions } from 'projects/cm-midas-api';
import { LockingService } from 'src/cm-services/public-api';
import { of } from 'rxjs';

describe('PatientRelationsService', () => {
  let service: PatientRelationsService;

  const mockApiRiskService = {
    getPatientRelations: jasmine.createSpy('getPatientRelations').and.returnValue(of({})),
    setPatientRelations: jasmine.createSpy('setPatientRelations').and.returnValue(of(1)),
    getPatientRelationMgmtNumber: jasmine.createSpy('getPatientRelationMgmtNumber').and.returnValue(of('INC-001')),
    isPatientRelationIncidentUnique: jasmine.createSpy('isPatientRelationIncidentUnique').and.returnValue(of(true)),
  };

  const mockLockingService = {
    removeLock: jasmine.createSpy('removeLock').and.returnValue(of({})),
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        PatientRelationsService,
        { provide: RiskService, useValue: mockApiRiskService },
        { provide: LockingService, useValue: mockLockingService },
      ],
    });

    service = TestBed.inject(PatientRelationsService);

    // Reset spies before each test
    mockApiRiskService.getPatientRelations.calls.reset();
    mockApiRiskService.setPatientRelations.calls.reset();
    mockApiRiskService.getPatientRelationMgmtNumber.calls.reset();
    mockApiRiskService.isPatientRelationIncidentUnique.calls.reset();
    mockLockingService.removeLock.calls.reset();
  });

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });
  });

  describe('getPatientRelations', () => {
    it('should pass inquiryMode as true when functionCode is PRI', () => {
      const functionCode: MidasFunctions = 'PRI';
      service.getPatientRelations(10, 20, functionCode, 'John Doe');

      expect(mockApiRiskService.getPatientRelations).toHaveBeenCalledWith(10, 20, true, 'John Doe');
    });

    it('should pass inquiryMode as false when functionCode is PRE', () => {
      const functionCode: MidasFunctions = 'PRE';
      service.getPatientRelations(10, 20, functionCode, '');

      expect(mockApiRiskService.getPatientRelations).toHaveBeenCalledWith(10, 20, false, '');
    });

    it('should pass inquiryMode as false when functionCode is any non-PRI value', () => {
      const functionCode: MidasFunctions = 'REG';
      service.getPatientRelations(5, 15, functionCode, 'Test Name');

      expect(mockApiRiskService.getPatientRelations).toHaveBeenCalledWith(5, 15, false, 'Test Name');
    });

    it('should return the observable from apiRiskService', () => {
      const result = service.getPatientRelations(1, 2, 'PRI', '');
      result.subscribe((data) => {
        expect(data).toEqual({});
      });
    });
  });

  describe('setPatientRelations', () => {
    const mockPatientRelations: PatientRelations = { OID: 1, Comment: 'Test' };
    const mockExtScreenData: UserFormForm = { Name: 'TestForm', OID: 100 };

    it('should call apiRiskService.setPatientRelations with correct payload and default saveOnly of 0', () => {
      service.setPatientRelations(mockPatientRelations, mockExtScreenData);

      expect(mockApiRiskService.setPatientRelations).toHaveBeenCalledWith({
        Data: mockPatientRelations,
        ExtScreenData: mockExtScreenData,
        SaveOnly: 0,
      });
    });

    it('should call apiRiskService.setPatientRelations with custom saveOnly value', () => {
      service.setPatientRelations(mockPatientRelations, mockExtScreenData, 1);

      expect(mockApiRiskService.setPatientRelations).toHaveBeenCalledWith({
        Data: mockPatientRelations,
        ExtScreenData: mockExtScreenData,
        SaveOnly: 1,
      });
    });

    it('should return the observable from apiRiskService', () => {
      const result = service.setPatientRelations(mockPatientRelations, mockExtScreenData);
      result.subscribe((data) => {
        expect(data).toBe(1);
      });
    });
  });

  describe('removeLock', () => {
    it('should call lockingService.removeLock with the provided lockID', () => {
      service.removeLock(42);

      expect(mockLockingService.removeLock).toHaveBeenCalledWith(42);
    });

    it('should return the result from lockingService.removeLock', () => {
      const result = service.removeLock(99);
      expect(result).toBeDefined();
    });
  });

  describe('createIncident', () => {
    it('should call apiRiskService.getPatientRelationMgmtNumber with the incident date', () => {
      service.createIncident('04/07/2026');

      expect(mockApiRiskService.getPatientRelationMgmtNumber).toHaveBeenCalledWith('04/07/2026');
    });

    it('should return the observable from apiRiskService', () => {
      const result = service.createIncident('01/01/2020');
      result.subscribe((data) => {
        expect(data).toBe('INC-001');
      });
    });
  });

  describe('isPatientRelIncidentUnique', () => {
    it('should call apiRiskService.isPatientRelationIncidentUnique with correct params', () => {
      service.isPatientRelIncidentUnique(123, 'INC-456');

      expect(mockApiRiskService.isPatientRelationIncidentUnique).toHaveBeenCalledWith(123, 'INC-456');
    });

    it('should return the observable from apiRiskService', () => {
      const result = service.isPatientRelIncidentUnique(1, 'INC-001');
      result.subscribe((data) => {
        expect(data).toBeTrue();
      });
    });
  });
});
