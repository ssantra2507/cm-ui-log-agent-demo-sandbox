import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { ReportService } from './report.service';
import mockReportList from './mock-report-list.json';

describe('ReportService', () => {
  let service: ReportService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
    });
    service = TestBed.inject(ReportService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should be created with useMockData defaulting to true', () => {
    expect(service).toBeTruthy();
    expect(service.useMockData).toBeTrue();
  });

  describe('getReportDefinition', () => {
    it('should return mock definition for known reportOID when useMockData is true', fakeAsync(() => {
      service.useMockData = true;

      service.getReportDefinition('552').subscribe((result) => {
        expect(result.OID).toBe(1);
        expect(result.Name).toBe('Patient Demographics Report');
        expect(result.FriendlyName).toBe('Patient Report');
        expect(result.Parameters.length).toBe(1);
        expect(result.Parameters[0].DisplayName).toBe('Medical Record Number');
      });

      tick(500);
    }));

    it('should return different mock definitions for each known reportOID', fakeAsync(() => {
      service.useMockData = true;

      service.getReportDefinition('553').subscribe((result) => {
        expect(result.OID).toBe(2);
        expect(result.Name).toBe('Register Summary Report');
        expect(result.Parameters[0].Mandatory).toBeTrue();
      });

      tick(500);

      service.getReportDefinition('681').subscribe((result) => {
        expect(result.OID).toBe(3);
        expect(result.Name).toBe('Discharge Summary Report');
        expect(result.Parameters[0].SpecialLookup).toBe('DischargeDisposition');
      });

      tick(500);

      service.getReportDefinition('423').subscribe((result) => {
        expect(result.OID).toBe(4);
        expect(result.Name).toBe('Quality Metrics Report');
        expect(result.Parameters.length).toBe(0);
      });

      tick(500);
    }));

    it('should return fallback definition for unknown reportOID', fakeAsync(() => {
      service.useMockData = true;

      service.getReportDefinition('999').subscribe((result) => {
        expect(result.OID).toBe(999);
        expect(result.Name).toBe('Unknown Report');
        expect(result.FriendlyName).toBe('Unknown Report');
        expect(result.Parameters.length).toBe(0);
      });

      tick(500);
    }));

    it('should return OID 0 for non-numeric unknown reportOID', fakeAsync(() => {
      service.useMockData = true;

      service.getReportDefinition('abc').subscribe((result) => {
        expect(result.OID).toBe(0);
        expect(result.Name).toBe('Unknown Report');
      });

      tick(500);
    }));

    it('should call HTTP GET when useMockData is false', () => {
      service.useMockData = false;

      service.getReportDefinition('552').subscribe((result) => {
        expect(result.Name).toBe('Test Report');
      });

      const req = httpMock.expectOne('/api/reports/552/definition');
      expect(req.request.method).toBe('GET');
      req.flush({ Name: 'Test Report' });
    });
  });

  describe('getReportList', () => {
    it('should return mock report list when useMockData is true', fakeAsync(() => {
      service.useMockData = true;

      service.getReportList().subscribe((result) => {
        expect(result).toEqual(mockReportList as any);
        expect(result.Reports.length).toBeGreaterThan(0);
        expect(result.Reports[0].OID).toBe(554);
      });

      tick(500);
    }));

    it('should call HTTP GET when useMockData is false', () => {
      service.useMockData = false;
      const mockResponse = { Reports: [{ OID: 1, Name: 'Report 1' }] };

      service.getReportList().subscribe((result) => {
        expect(result).toEqual(mockResponse as any);
      });

      const req = httpMock.expectOne('/api/reports/list');
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });
});
