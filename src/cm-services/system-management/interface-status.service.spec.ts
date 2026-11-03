import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import {
  InterfaceStatusService,
  InterfaceNamespaceList,
  InterfaceProcessorStatus,
  InterfaceSearchCriteria,
  InterfaceSearchResult,
  InterfaceTransactionDetail,
} from './interface-status.service';
import { EnvironmentService } from '../core/environment.service';

describe('InterfaceStatusService', () => {
  let service: InterfaceStatusService;
  let httpMock: HttpTestingController;
  let environmentServiceSpy: jasmine.SpyObj<EnvironmentService>;

  const mockApiUrl = 'https://test.api.com';

  beforeEach(() => {
    // Mock EnvironmentService
    environmentServiceSpy = jasmine.createSpyObj('EnvironmentService', [], {
      Config: { ApiUrl: mockApiUrl },
    });

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        InterfaceStatusService,
        { provide: EnvironmentService, useValue: environmentServiceSpy },
      ],
    });

    service = TestBed.inject(InterfaceStatusService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify(); // Ensure no outstanding requests
  });

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });

    it('should have environmentService injected', () => {
      expect(service['environmentService']).toBe(environmentServiceSpy);
    });

    it('should have http injected', () => {
      expect(service['http']).toBeTruthy();
    });
  });

  describe('baseUrl getter', () => {
    it('should return API URL from environment service', () => {
      expect(service['baseUrl']).toBe(mockApiUrl);
    });

    it('should return empty string when Config is null', () => {
      // Override the spy's Config
      Object.defineProperty(environmentServiceSpy, 'Config', {
        get: () => null,
        configurable: true,
      });

      expect(service['baseUrl']).toBe('');
    });

    it('should return empty string when ApiUrl is undefined', () => {
      Object.defineProperty(environmentServiceSpy, 'Config', {
        get: () => ({ ApiUrl: undefined }),
        configurable: true,
      });

      expect(service['baseUrl']).toBe('');
    });
  });

  describe('getNamespaces', () => {
    it('should call GET /api/SystemManager/interfacestatus/namespaces', () => {
      const mockResponse: InterfaceNamespaceList = {
        Server: 'TestServer',
        Namespaces: [
          { Code: 'DEV', Name: 'Development' },
          { Code: 'PROD', Name: 'Production' },
        ],
        SessionNamespace: 'DEV',
      };

      service.getNamespaces().subscribe((response) => {
        expect(response).toEqual(mockResponse);
      });

      const req = httpMock.expectOne(`${mockApiUrl}/api/SystemManager/interfacestatus/namespaces`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should return Observable of InterfaceNamespaceList', (done) => {
      const mockResponse: InterfaceNamespaceList = {
        Server: 'Server1',
        Namespaces: [],
        SessionNamespace: 'TEST',
      };

      service.getNamespaces().subscribe((response) => {
        expect(response).toEqual(mockResponse);
        done();
      });

      httpMock.expectOne(`${mockApiUrl}/api/SystemManager/interfacestatus/namespaces`).flush(mockResponse);
    });
  });

  describe('getTree', () => {
    it('should call GET /api/SystemManager/interfacestatus/tree with encoded namespace', () => {
      const areaCode = 'DEV';
      const mockResponse: InterfaceSearchResult = {
        Namespace: areaCode,
        SearchNode: '',
        Search1: '',
        Search2: '',
        Conditional: 'OR',
        HL7Segment: '',
        StartDate: '',
        EndDate: '',
        ProblemsOnly: false,
        RejectedOnly: false,
        NumberOfTxnsFound: 10,
        MaxLimitReached: false,
        Interfaces: [],
      };

      service.getTree(areaCode).subscribe((response) => {
        expect(response).toEqual(mockResponse);
      });

      const req = httpMock.expectOne(`${mockApiUrl}/api/SystemManager/interfacestatus/tree?namespace=DEV`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should encode special characters in namespace parameter', () => {
      const areaCode = 'TEST&SPECIAL';

      service.getTree(areaCode).subscribe();

      const req = httpMock.expectOne(
        `${mockApiUrl}/api/SystemManager/interfacestatus/tree?namespace=TEST%26SPECIAL`
      );
      expect(req.request.method).toBe('GET');
      req.flush({} as InterfaceSearchResult);
    });
  });

  describe('getStatus', () => {
    it('should call GET /api/SystemManager/interfacestatus/status with encoded namespace', () => {
      const areaCode = 'PROD';
      const mockResponse: InterfaceProcessorStatus = {
        Link: 'Connected',
        Processor: 'Running',
      };

      service.getStatus(areaCode).subscribe((response) => {
        expect(response).toEqual(mockResponse);
      });

      const req = httpMock.expectOne(`${mockApiUrl}/api/SystemManager/interfacestatus/status?namespace=PROD`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should encode special characters in namespace parameter', () => {
      const areaCode = 'TEST/AREA';

      service.getStatus(areaCode).subscribe();

      const req = httpMock.expectOne(
        `${mockApiUrl}/api/SystemManager/interfacestatus/status?namespace=TEST%2FAREA`
      );
      expect(req.request.method).toBe('GET');
      req.flush({} as InterfaceProcessorStatus);
    });

    it('should return Observable of InterfaceProcessorStatus', (done) => {
      const mockResponse: InterfaceProcessorStatus = {
        Link: 'Offline',
        Processor: 'Stopped',
      };

      service.getStatus('TEST').subscribe((response) => {
        expect(response.Link).toBe('Offline');
        expect(response.Processor).toBe('Stopped');
        done();
      });

      httpMock.expectOne(`${mockApiUrl}/api/SystemManager/interfacestatus/status?namespace=TEST`).flush(mockResponse);
    });
  });

  describe('search', () => {
    it('should call POST /api/SystemManager/interfacestatus/search with criteria', () => {
      const criteria: InterfaceSearchCriteria = {
        Namespace: 'DEV',
        SearchNode: 'ADT',
        Search1: 'John',
        Search2: '',
        Conditional: 'OR',
        HL7Segment: 'PID',
        StartDate: '1/1/2024',
        EndDate: '1/31/2024',
        ProblemsOnly: false,
        RejectedOnly: false,
      };

      const mockResponse: InterfaceSearchResult = {
        ...criteria,
        NumberOfTxnsFound: 5,
        MaxLimitReached: false,
        Interfaces: [],
      };

      service.search(criteria).subscribe((response) => {
        expect(response).toEqual(mockResponse);
      });

      const req = httpMock.expectOne(`${mockApiUrl}/api/SystemManager/interfacestatus/search`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(criteria);
      req.flush(mockResponse);
    });

    it('should handle search with all filters enabled', () => {
      const criteria: InterfaceSearchCriteria = {
        Namespace: 'PROD',
        SearchNode: 'HL7',
        Search1: 'test1',
        Search2: 'test2',
        Conditional: 'AND',
        HL7Segment: 'MSH',
        StartDate: '1/1/2024',
        EndDate: '12/31/2024',
        ProblemsOnly: true,
        RejectedOnly: true,
      };

      service.search(criteria).subscribe();

      const req = httpMock.expectOne(`${mockApiUrl}/api/SystemManager/interfacestatus/search`);
      expect(req.request.body.ProblemsOnly).toBe(true);
      expect(req.request.body.RejectedOnly).toBe(true);
      expect(req.request.body.Conditional).toBe('AND');
      req.flush({} as InterfaceSearchResult);
    });

    it('should return Observable of InterfaceSearchResult', (done) => {
      const criteria: InterfaceSearchCriteria = {
        Namespace: 'TEST',
        SearchNode: '',
        Search1: '',
        Search2: '',
        Conditional: 'OR',
        HL7Segment: '',
        StartDate: '',
        EndDate: '1/1/2024',
        ProblemsOnly: false,
        RejectedOnly: false,
      };

      const mockResponse: InterfaceSearchResult = {
        ...criteria,
        NumberOfTxnsFound: 100,
        MaxLimitReached: true,
        Interfaces: [],
      };

      service.search(criteria).subscribe((response) => {
        expect(response.NumberOfTxnsFound).toBe(100);
        expect(response.MaxLimitReached).toBe(true);
        done();
      });

      httpMock.expectOne(`${mockApiUrl}/api/SystemManager/interfacestatus/search`).flush(mockResponse);
    });
  });

  describe('getTransaction', () => {
    it('should call GET /api/SystemManager/interfacestatus/transaction with encoded parameters', () => {
      const transactionCode = 'TXN123';
      const areaCode = 'DEV';
      const mockResponse: InterfaceTransactionDetail = {
        Code: transactionCode,
        Namespace: areaCode,
        Node: 'ADT',
        PatientName: 'Doe, John',
        UniversalID: 'U123456',
        AccountNumber: 'A789',
        FacilityName: 'Main Hospital',
        EncounterType: 'Inpatient',
        Location: 'ICU',
        DateProcessed: '1/15/2024',
        TimeProcessed: '14:30',
        IsHL7: true,
        Problems: [],
        ProblemsExist: false,
        RawData: ['MSH|^~\\&|...'],
        RawDataSeparated: ['MSH|^~\\&|...', '', 'PID|...'],
      };

      service.getTransaction(transactionCode, areaCode).subscribe((response) => {
        expect(response).toEqual(mockResponse);
      });

      const req = httpMock.expectOne(
        `${mockApiUrl}/api/SystemManager/interfacestatus/transaction?transactionCode=TXN123&namespace=DEV`
      );
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should encode special characters in both parameters', () => {
      const transactionCode = 'TXN&123';
      const areaCode = 'TEST/AREA';

      service.getTransaction(transactionCode, areaCode).subscribe();

      const req = httpMock.expectOne(
        `${mockApiUrl}/api/SystemManager/interfacestatus/transaction?transactionCode=TXN%26123&namespace=TEST%2FAREA`
      );
      expect(req.request.method).toBe('GET');
      req.flush({} as InterfaceTransactionDetail);
    });

    it('should return transaction with problems', (done) => {
      const mockResponse: InterfaceTransactionDetail = {
        Code: 'TXN999',
        Namespace: 'PROD',
        Node: 'HL7',
        PatientName: 'Smith, Jane',
        UniversalID: 'U999',
        AccountNumber: 'A999',
        FacilityName: 'East Clinic',
        EncounterType: 'Outpatient',
        Location: 'ER',
        DateProcessed: '2/1/2024',
        TimeProcessed: '08:15',
        IsHL7: true,
        Problems: ['Error: Missing PID segment', 'Warning: Invalid date format'],
        ProblemsExist: true,
        RawData: ['MSH|...'],
        RawDataSeparated: ['MSH|...'],
      };

      service.getTransaction('TXN999', 'PROD').subscribe((response) => {
        expect(response.ProblemsExist).toBe(true);
        expect(response.Problems.length).toBe(2);
        done();
      });

      httpMock
        .expectOne(`${mockApiUrl}/api/SystemManager/interfacestatus/transaction?transactionCode=TXN999&namespace=PROD`)
        .flush(mockResponse);
    });

    it('should return non-HL7 transaction', (done) => {
      const mockResponse: InterfaceTransactionDetail = {
        Code: 'TXN-XML',
        Namespace: 'DEV',
        Node: 'XML',
        PatientName: 'Test Patient',
        UniversalID: 'UXML',
        AccountNumber: 'AXML',
        FacilityName: 'Test Facility',
        EncounterType: 'Test',
        Location: 'Test Location',
        DateProcessed: '3/1/2024',
        TimeProcessed: '12:00',
        IsHL7: false,
        Problems: [],
        ProblemsExist: false,
        RawData: ['<xml>...</xml>'],
        RawDataSeparated: ['<xml>...</xml>'],
      };

      service.getTransaction('TXN-XML', 'DEV').subscribe((response) => {
        expect(response.IsHL7).toBe(false);
        done();
      });

      httpMock
        .expectOne(`${mockApiUrl}/api/SystemManager/interfacestatus/transaction?transactionCode=TXN-XML&namespace=DEV`)
        .flush(mockResponse);
    });
  });
});
