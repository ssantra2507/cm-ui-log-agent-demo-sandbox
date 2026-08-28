import { TestBed } from '@angular/core/testing';
import { WorkersCompensationService } from './workers-compensation.service';
import { EmployeeService, RiskService, WorkersCompensation, UserFormForm, MidasFunctions } from 'projects/cm-midas-api';
import { NonPatientDeleteModules } from 'src/cm-model/patient-relations';
import { of } from 'rxjs';

describe('WorkersCompensationService', () => {
  let service: WorkersCompensationService;

  const mockApiRiskService = {
    getWorkersCompensation: jasmine.createSpy('getWorkersCompensation').and.returnValue(of({})),
    setWorkersCompensation: jasmine.createSpy('setWorkersCompensation').and.returnValue(of(1)),
    getWorkersCompIncidentNumber: jasmine.createSpy('getWorkersCompIncidentNumber').and.returnValue(of('WC-001')),
    isWorkersCompIncidentUnique: jasmine.createSpy('isWorkersCompIncidentUnique').and.returnValue(of(true)),
    getWorkersCompInfo: jasmine.createSpy('getWorkersCompInfo').and.returnValue(of({ EmployeeOID: 1, OID: 2 })),
    deleteNotPatientEpisode: jasmine.createSpy('deleteNotPatientEpisode').and.returnValue(of('')),
  };

  const mockApiEmployeeService = {
    getEmployee: jasmine.createSpy('getEmployee').and.returnValue(of({ OID: 42, Name: 'Doe, Jane' })),
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        WorkersCompensationService,
        { provide: RiskService, useValue: mockApiRiskService },
        { provide: EmployeeService, useValue: mockApiEmployeeService },
      ],
    });

    service = TestBed.inject(WorkersCompensationService);

    Object.values(mockApiRiskService).forEach((spy) => (spy as jasmine.Spy).calls.reset());
    Object.values(mockApiEmployeeService).forEach((spy) => (spy as jasmine.Spy).calls.reset());
  });

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });
  });

  // verifies getWorkersCompensation translates functionCode === 'WKCPI' into the inquiryMode boolean (both branches)
  describe('getWorkersCompensation', () => {
    it('should pass inquiryMode as true when functionCode is WKCPI', () => {
      const functionCode: MidasFunctions = 'WKCPI';
      service.getWorkersCompensation(10, 20, functionCode);

      expect(mockApiRiskService.getWorkersCompensation).toHaveBeenCalledWith(10, 20, true);
    });

    it('should pass inquiryMode as false when functionCode is WKCPE', () => {
      const functionCode: MidasFunctions = 'WKCPE';
      service.getWorkersCompensation(10, 20, functionCode);

      expect(mockApiRiskService.getWorkersCompensation).toHaveBeenCalledWith(10, 20, false);
    });

    it('should pass inquiryMode as false for any other function code', () => {
      const functionCode: MidasFunctions = 'REG';
      service.getWorkersCompensation(5, 15, functionCode);

      expect(mockApiRiskService.getWorkersCompensation).toHaveBeenCalledWith(5, 15, false);
    });

    it('should return the observable from apiRiskService', () => {
      const result = service.getWorkersCompensation(1, 2, 'WKCPI');
      result.subscribe((data) => {
        expect(data).toEqual({});
      });
    });
  });

  // verifies saveWorkersCompensation builds the ExtendedScreenTuple payload and defaults saveOnly to 0
  describe('saveWorkersCompensation', () => {
    const mockData: WorkersCompensation = { OID: 1 } as WorkersCompensation;
    const mockExtScreenData: UserFormForm = { Name: 'TestForm', OID: 100 };

    it('should call apiRiskService.setWorkersCompensation with correct payload and default saveOnly of 0', () => {
      service.saveWorkersCompensation(mockData, mockExtScreenData);

      expect(mockApiRiskService.setWorkersCompensation).toHaveBeenCalledWith({
        Data: mockData,
        ExtScreenData: mockExtScreenData,
        SaveOnly: 0,
      });
    });

    it('should call apiRiskService.setWorkersCompensation with a custom saveOnly value', () => {
      service.saveWorkersCompensation(mockData, mockExtScreenData, 1);

      expect(mockApiRiskService.setWorkersCompensation).toHaveBeenCalledWith({
        Data: mockData,
        ExtScreenData: mockExtScreenData,
        SaveOnly: 1,
      });
    });

    it('should return the observable from apiRiskService', () => {
      const result = service.saveWorkersCompensation(mockData, mockExtScreenData);
      result.subscribe((data) => {
        expect(data).toBe(1);
      });
    });
  });

  // verifies getIncidentNumber (auto incident-number generation) delegates to WorkersCompIncNumGet
  describe('getIncidentNumber', () => {
    it('should call apiRiskService.getWorkersCompIncidentNumber with the injury date', () => {
      service.getIncidentNumber('01/01/2024');

      expect(mockApiRiskService.getWorkersCompIncidentNumber).toHaveBeenCalledWith('01/01/2024');
    });

    it('should return the observable from apiRiskService', () => {
      const result = service.getIncidentNumber('01/01/2024');
      result.subscribe((data) => {
        expect(data).toBe('WC-001');
      });
    });
  });

  // verifies isIncidentNumberUnique (uniqueness check) delegates to WorkersCompIsIncNumUnique
  describe('isIncidentNumberUnique', () => {
    it('should call apiRiskService.isWorkersCompIncidentUnique with correct params', () => {
      service.isIncidentNumberUnique(123, 'WC-456');

      expect(mockApiRiskService.isWorkersCompIncidentUnique).toHaveBeenCalledWith(123, 'WC-456');
    });

    it('should return the observable from apiRiskService', () => {
      const result = service.isIncidentNumberUnique(1, 'WC-001');
      result.subscribe((data) => {
        expect(data).toBeTrue();
      });
    });
  });

  // verifies getWorkersCompInfo (legacy launch-by-incident-number resolution) delegates to WorkersCompIncInfoGet
  describe('getWorkersCompInfo', () => {
    it('should call apiRiskService.getWorkersCompInfo with the injury number', () => {
      service.getWorkersCompInfo('WC-001');

      expect(mockApiRiskService.getWorkersCompInfo).toHaveBeenCalledWith('WC-001');
    });

    it('should return the observable from apiRiskService', () => {
      const result = service.getWorkersCompInfo('WC-001');
      result.subscribe((data) => {
        expect(data).toEqual({ EmployeeOID: 1, OID: 2 });
      });
    });
  });

  // verifies getEmployee delegates straight through to the EmployeeService demographic-strip lookup
  describe('getEmployee', () => {
    it('should call apiEmployeeService.getEmployee with the employeeOID', () => {
      service.getEmployee(42);

      expect(mockApiEmployeeService.getEmployee).toHaveBeenCalledWith(42);
    });

    it('should return the observable from apiEmployeeService', (done) => {
      service.getEmployee(42).subscribe((employee) => {
        expect(employee).toEqual({ OID: 42, Name: 'Doe, Jane' });
        done();
      });
    });
  });

  // verifies deleteEpisode passes the WorkersComp module + legacy arg order (caseNumber=injuryNo, patientName=employeeName, functionCode)
  describe('deleteEpisode', () => {
    it('should call apiRiskService.deleteNotPatientEpisode with the WorkersComp module and legacy argument order', () => {
      service.deleteEpisode(55, 'WC-999', 'Doe, Jane', 'WKCPE');

      expect(mockApiRiskService.deleteNotPatientEpisode).toHaveBeenCalledWith(
        55,
        NonPatientDeleteModules.WorkersComp,
        'WC-999',
        'Doe, Jane',
        'WKCPE'
      );
    });

    it('should return the observable from apiRiskService', () => {
      const result = service.deleteEpisode(1, 'WC-001', 'Doe, Jane', 'WKCPE');
      result.subscribe((data) => {
        expect(data).toBe('');
      });
    });
  });
});
