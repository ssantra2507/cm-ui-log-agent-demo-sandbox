import { HttpClientTestingModule } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ReportService } from 'src/app/cm-services/public-api';
import { HttpClient } from '@angular/common/http';
import { HomeService } from 'projects/cm-midas-api';

xdescribe('ReportService', () => {
  let service: ReportService;
  let http: HttpClient;
  let apiHomeService: HomeService;

  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [HomeService],
    })
  );

  beforeEach(() => {
    service = TestBed.inject(ReportService);
    http = TestBed.inject(HttpClient);
    apiHomeService = TestBed.inject(HomeService);
  });

  xit('should be created', () => {
    const service: ReportService = TestBed.inject(ReportService);
    expect(service).toBeTruthy();
  });

  xdescribe(`getStandardReports`, () => {
    xit(`should get Standard Reports`, () => {
      // Arrange
      const getReportsListSpy = spyOn(apiHomeService, 'getReportsList').and.callThrough();
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify({ SessionID: '123' }));

      // Act
      // service.getStandardReports('REG');

      // Assert
      expect(getReportsListSpy).toHaveBeenCalled();
    });
  });

  xdescribe(`getStandardReportDetail`, () => {
    xit(`should get Standard Report Detail`, () => {
      // Arrange
      const getStandardReportSpy = spyOn(apiHomeService, 'getStandardReport').and.callThrough();
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify({ SessionID: '123' }));

      // Act
      // service.getStandardReportDetail(1, 1);

      // Assert
      expect(getStandardReportSpy).toHaveBeenCalled();
    });
  });

  xdescribe(`getUserReports`, () => {
    xit(`should get User Reports`, () => {
      // Arrange
      const getUserProccessingReportsSpy = spyOn(apiHomeService, 'getUserProccessingReports').and.callThrough();
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify({ SessionID: '123' }));

      // Act
      // service.getUserReports();

      // Assert
      expect(getUserProccessingReportsSpy).toHaveBeenCalled();
    });
  });
});
