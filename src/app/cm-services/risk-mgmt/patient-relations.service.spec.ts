import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { PatientRelationsService } from './patient-relations.service';
import { HttpClient } from '@angular/common/http';
import * as testData from 'src/app/cm-app/test-data/variables';
import { RiskService as ApiRiskService, CoreService as ApiCoreService } from 'projects/cm-midas-api';
import { LockingService } from 'src/app/cm-services/public-api';

describe('PatientRelationsService', () => {
  let service: PatientRelationsService;
  let http: HttpClient;
  let apiRiskService: ApiRiskService;
  let lockingService: LockingService;

  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [ApiRiskService, ApiCoreService],
    })
  );

  beforeEach(() => {
    service = TestBed.inject(PatientRelationsService);
    http = TestBed.inject(HttpClient);
    apiRiskService = TestBed.inject(ApiRiskService);
    lockingService = TestBed.inject(LockingService);
  });

  it('should be created', () => {
    const service: PatientRelationsService = TestBed.inject(PatientRelationsService);
    expect(service).toBeTruthy();
  });

  describe(`getPatientRelations`, () => {
    it(`should get Patient Relations`, () => {
      // Arrange
      const getPatientRelationsSpy = spyOn(apiRiskService, 'getPatientRelations').and.callThrough();
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(testData.midasUser));

      // Act
      service.getPatientRelations(1, 1, 'REG', '');

      // Assert
      expect(getPatientRelationsSpy).toHaveBeenCalled();
    });

    it(`should get Patient Relations`, () => {
      // Arrange
      const getPatientRelationsSpy = spyOn(apiRiskService, 'getPatientRelations').and.callThrough();
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(testData.midasUser));

      // Act
      service.getPatientRelations(1, 1, 'RI', '');

      // Assert
      expect(getPatientRelationsSpy).toHaveBeenCalled();
    });
  });

  describe(`setPatientRelations`, () => {
    it(`should set Patient Relations`, () => {
      // Arrange
      const setPatientRelationsSpy = spyOn(apiRiskService, 'setPatientRelations').and.callThrough();
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(testData.midasUser));

      // Act
      service.setPatientRelations({}, {});

      // Assert
      expect(setPatientRelationsSpy).toHaveBeenCalled();
    });
  });

  describe(`removeLock`, () => {
    it(`should remove Lock`, () => {
      // Arrange
      const removeLockSpy = spyOn(lockingService, 'removeLock').and.callThrough();

      // Act
      service.removeLock(1);

      // Assert
      expect(removeLockSpy).toHaveBeenCalled();
    });
  });

  describe(`createIncident`, () => {
    it(`should create Incident`, () => {
      // Arrange
      const getPatientRelationMgmtNumberSpy = spyOn(apiRiskService, 'getPatientRelationMgmtNumber').and.callThrough();
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(testData.midasUser));

      // Act
      service.createIncident('2020-01-01');

      // Assert
      expect(getPatientRelationMgmtNumberSpy).toHaveBeenCalled();
    });
  });
});
