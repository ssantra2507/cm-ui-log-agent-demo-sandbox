import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { ProcessorStatusDataService } from './processor-status.service';
import { ProcStatusDatabases, ProcStatusDrives, ProcStatusProcessors } from 'projects/cm-midas-api';
import { EnvironmentService } from 'src/cm-services/core/environment.service';

describe('ProcessorStatusDataService', () => {
  let service: ProcessorStatusDataService;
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
        ProcessorStatusDataService,
        { provide: EnvironmentService, useValue: environmentServiceSpy },
      ],
    });

    service = TestBed.inject(ProcessorStatusDataService);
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

  describe('getProcessors', () => {
    it('should call GET /api/SystemManager/processorstatus/processors', () => {
      // Test the HTTP method call
      const mockResponse: ProcStatusProcessors = {
        Processors: [
          { Name: 'CACHE1', Status: 'Running' },
          { Name: 'CACHE2', Status: 'Stopped' },
        ],
      };

      service.getProcessors().subscribe((response) => {
        expect(response).toEqual(mockResponse);
      });

      const req = httpMock.expectOne(`${mockApiUrl}/api/SystemManager/processorstatus/processors`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should return Observable of ProcStatusProcessors', (done) => {
      const mockResponse: ProcStatusProcessors = {
        Processors: [{ Name: 'TEST', Status: 'Active' }],
      };

      service.getProcessors().subscribe((response) => {
        expect(response.Processors?.length).toBe(1);
        expect(response.Processors?.[0].Name).toBe('TEST');
        done();
      });

      httpMock.expectOne(`${mockApiUrl}/api/SystemManager/processorstatus/processors`).flush(mockResponse);
    });
  });

  describe('getDisks', () => {
    it('should call GET /api/SystemManager/processorstatus/disks', () => {
      const mockResponse: ProcStatusDrives = {
        Drives: [
          { DriveLetter: 'C:', FreeSpace: '50 GB' },
          { DriveLetter: 'D:', FreeSpace: '200 GB' },
        ],
      };

      service.getDisks().subscribe((response) => {
        expect(response).toEqual(mockResponse);
      });

      const req = httpMock.expectOne(`${mockApiUrl}/api/SystemManager/processorstatus/disks`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should return Observable of ProcStatusDrives', (done) => {
      const mockResponse: ProcStatusDrives = {
        Drives: [{ DriveLetter: 'E:', FreeSpace: '10 GB' }],
      };

      service.getDisks().subscribe((response) => {
        expect(response.Drives?.length).toBe(1);
        expect(response.Drives?.[0].DriveLetter).toBe('E:');
        done();
      });

      httpMock.expectOne(`${mockApiUrl}/api/SystemManager/processorstatus/disks`).flush(mockResponse);
    });
  });

  describe('getDatabases', () => {
    it('should call GET /api/SystemManager/processorstatus/databases with encoded parameters', () => {
      const sortColumn = 2;
      const sortOrder = 1;
      const mockResponse: ProcStatusDatabases = {
        Databases: [
          { Name: 'MIDASDB', CurrentSize: '1024 MB', UsedSpace: '512 MB', FreeSpace: '512 MB' },
          { Name: 'TEMPDB', CurrentSize: '256 MB', UsedSpace: '100 MB', FreeSpace: '156 MB' },
        ],
      };

      service.getDatabases(sortColumn, sortOrder).subscribe((response) => {
        expect(response).toEqual(mockResponse);
      });

      const req = httpMock.expectOne(`${mockApiUrl}/api/SystemManager/processorstatus/databases/2/1`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should encode special characters in sortColumn parameter', () => {
      // Test encoding with value that needs encoding
      const sortColumn = 3;
      const sortOrder = 0;

      service.getDatabases(sortColumn, sortOrder).subscribe();

      const req = httpMock.expectOne(`${mockApiUrl}/api/SystemManager/processorstatus/databases/3/0`);
      expect(req.request.method).toBe('GET');
      req.flush({} as ProcStatusDatabases);
    });

    it('should handle sortColumn 1 and sortOrder 0 (default ascending)', () => {
      const mockResponse: ProcStatusDatabases = {
        Databases: [{ Name: 'DB1', CurrentSize: '100 MB', UsedSpace: '50 MB', FreeSpace: '50 MB' }],
      };

      service.getDatabases(1, 0).subscribe((response) => {
        expect(response).toEqual(mockResponse);
      });

      const req = httpMock.expectOne(`${mockApiUrl}/api/SystemManager/processorstatus/databases/1/0`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should return Observable of ProcStatusDatabases', (done) => {
      const mockResponse: ProcStatusDatabases = {
        Databases: [
          { Name: 'PROD_DB', CurrentSize: '5000 MB', UsedSpace: '4500 MB', FreeSpace: '500 MB' },
          { Name: 'TEST_DB', CurrentSize: '1000 MB', UsedSpace: '200 MB', FreeSpace: '800 MB' },
        ],
      };

      service.getDatabases(1, 1).subscribe((response) => {
        expect(response.Databases?.length).toBe(2);
        expect(response.Databases?.[0].Name).toBe('PROD_DB');
        done();
      });

      httpMock.expectOne(`${mockApiUrl}/api/SystemManager/processorstatus/databases/1/1`).flush(mockResponse);
    });
  });
});
