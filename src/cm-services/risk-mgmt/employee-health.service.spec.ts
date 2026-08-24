import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { EmployeeHealth, EmployeeService, MidasFunctions, RiskService, UserFormForm } from 'projects/cm-midas-api';
import { NonPatientDeleteModules } from 'src/cm-model/patient-relations';
import { EmployeeHealthService } from './employee-health.service';

describe('EmployeeHealthService', () => {
  let service: EmployeeHealthService;

  const mockApiRiskService = {
    getEmployeeHealthOID: jasmine.createSpy('getEmployeeHealthOID').and.returnValue(of(7)),
    getEmployeeHealth: jasmine.createSpy('getEmployeeHealth').and.returnValue(of({ Data: {}, ExtScreenData: null })),
    setEmployeeHealth: jasmine.createSpy('setEmployeeHealth').and.returnValue(of(1)),
    deleteNotPatientEpisode: jasmine.createSpy('deleteNotPatientEpisode').and.returnValue(of('')),
    getEmployeeHealthIncidentNumber: jasmine
      .createSpy('getEmployeeHealthIncidentNumber')
      .and.returnValue(of('EH-100')),
  };

  const mockApiEmployeeService = {
    getEmployee: jasmine.createSpy('getEmployee').and.returnValue(of({ OID: 42, Name: 'Doe, Jane' })),
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        EmployeeHealthService,
        { provide: RiskService, useValue: mockApiRiskService },
        { provide: EmployeeService, useValue: mockApiEmployeeService },
      ],
    });
    service = TestBed.inject(EmployeeHealthService);
    Object.values(mockApiRiskService).forEach((spy) => (spy as jasmine.Spy).calls.reset());
    Object.values(mockApiEmployeeService).forEach((spy) => (spy as jasmine.Spy).calls.reset());
  });

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });
  });

  // verifies getEmployeeHealthOID forwards the employeeOID straight through to EmplHealthGetOID
  describe('getEmployeeHealthOID', () => {
    it('should delegate to apiRiskService.getEmployeeHealthOID with the employeeOID', () => {
      service.getEmployeeHealthOID(42);

      expect(mockApiRiskService.getEmployeeHealthOID).toHaveBeenCalledWith(42);
    });

    it('should return the observable emitted by the api service', (done) => {
      service.getEmployeeHealthOID(42).subscribe((oid) => {
        expect(oid).toBe(7);
        done();
      });
    });
  });

  // verifies getEmployeeHealth translates functionCode === 'EMHI' into the inquiryMode boolean (both branches)
  describe('getEmployeeHealth', () => {
    it('should pass inquiryMode = true when functionCode is EMHI', () => {
      service.getEmployeeHealth(1, 2, 'EMHI' as MidasFunctions);

      expect(mockApiRiskService.getEmployeeHealth).toHaveBeenCalledWith(1, 2, true);
    });

    it('should pass inquiryMode = false when functionCode is EMHE', () => {
      service.getEmployeeHealth(1, 2, 'EMHE' as MidasFunctions);

      expect(mockApiRiskService.getEmployeeHealth).toHaveBeenCalledWith(1, 2, false);
    });

    it('should pass inquiryMode = false for any other function code', () => {
      service.getEmployeeHealth(10, 20, 'REG' as MidasFunctions);

      expect(mockApiRiskService.getEmployeeHealth).toHaveBeenCalledWith(10, 20, false);
    });

    it('should return the observable emitted by the api service', (done) => {
      service.getEmployeeHealth(1, 2, 'EMHE' as MidasFunctions).subscribe((result) => {
        expect(result).toEqual({ Data: {}, ExtScreenData: null });
        done();
      });
    });
  });

  // verifies saveEmployeeHealth wraps data + extScreenData + saveOnly into the ExtendedScreenTuple payload,
  // and that saveOnly defaults to 0 when not supplied
  describe('saveEmployeeHealth', () => {
    const mockData: EmployeeHealth = { OID: 5 } as EmployeeHealth;
    const mockExtScreenData: UserFormForm = { Name: 'TestForm' } as UserFormForm;

    it('should call apiRiskService.setEmployeeHealth with the wrapped payload and default saveOnly of 0', () => {
      service.saveEmployeeHealth(mockData, mockExtScreenData);

      expect(mockApiRiskService.setEmployeeHealth).toHaveBeenCalledWith({
        Data: mockData,
        ExtScreenData: mockExtScreenData,
        SaveOnly: 0,
      });
    });

    it('should call apiRiskService.setEmployeeHealth with a custom saveOnly value', () => {
      service.saveEmployeeHealth(mockData, mockExtScreenData, 1);

      expect(mockApiRiskService.setEmployeeHealth).toHaveBeenCalledWith({
        Data: mockData,
        ExtScreenData: mockExtScreenData,
        SaveOnly: 1,
      });
    });

    it('should pass a null extScreenData through unchanged', () => {
      service.saveEmployeeHealth(mockData, null, 0);

      expect(mockApiRiskService.setEmployeeHealth).toHaveBeenCalledWith({
        Data: mockData,
        ExtScreenData: null,
        SaveOnly: 0,
      });
    });

    it('should return the OID emitted by the api service', (done) => {
      service.saveEmployeeHealth(mockData, mockExtScreenData).subscribe((oid) => {
        expect(oid).toBe(1);
        done();
      });
    });
  });

  // verifies getEmployee delegates straight through to the EmployeeService demographic-strip lookup
  describe('getEmployee', () => {
    it('should delegate to apiEmployeeService.getEmployee with the employeeOID', () => {
      service.getEmployee(42);

      expect(mockApiEmployeeService.getEmployee).toHaveBeenCalledWith(42);
    });

    it('should return the observable emitted by the api service', (done) => {
      service.getEmployee(42).subscribe((employee) => {
        expect(employee).toEqual({ OID: 42, Name: 'Doe, Jane' });
        done();
      });
    });
  });

  // verifies getIncidentNumber (AB#1707172) delegates to the Employee-Health-specific incident-number
  // endpoint with no arguments
  describe('getIncidentNumber', () => {
    it('should delegate to apiRiskService.getEmployeeHealthIncidentNumber', () => {
      service.getIncidentNumber();

      expect(mockApiRiskService.getEmployeeHealthIncidentNumber).toHaveBeenCalledWith();
    });

    it('should return the observable emitted by the api service', (done) => {
      service.getIncidentNumber().subscribe((incidentNumber) => {
        expect(incidentNumber).toBe('EH-100');
        done();
      });
    });
  });

  // verifies deleteEpisode passes the EmployeeHealth module + legacy arg order
  // (caseNumber="", patientName=employeeName, functionCode=active function)
  describe('deleteEpisode', () => {
    it('should call apiRiskService.deleteNotPatientEpisode with the EmployeeHealth module and legacy argument order', () => {
      service.deleteEpisode(99, 'Doe, Jane', 'EMHE' as MidasFunctions);

      expect(mockApiRiskService.deleteNotPatientEpisode).toHaveBeenCalledWith(
        99,
        NonPatientDeleteModules.EmployeeHealth,
        '',
        'Doe, Jane',
        'EMHE'
      );
    });

    it('should return the observable emitted by the api service', (done) => {
      service.deleteEpisode(1, 'Doe, Jane', 'EMHE' as MidasFunctions).subscribe((result) => {
        expect(result).toBe('');
        done();
      });
    });
  });
});
