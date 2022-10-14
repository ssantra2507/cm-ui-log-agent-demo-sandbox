import { HttpClientTestingModule } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ReportService } from 'src/cm-services/public-api';
import { HttpClient } from '@angular/common/http';
import { HomeService } from 'projects/cm-midas-api';

describe('ReportService', () => {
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

  it('should be created', () => {
    const service: ReportService = TestBed.inject(ReportService);
    expect(service).toBeTruthy();
  });

  // describe(`getStandardReports`, () => {
  //   it(`should get Standard Reports`, () => {
  //     // Arrange
  //     const getReportsListSpy = spyOn(apiHomeService, 'getReportsList').and.callThrough();
  //     spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify({ SessionID: '123' }));

  //     // Act
  //     service.getStandardReports('REG');

  //     // Assert
  //     expect(getReportsListSpy).toHaveBeenCalled();
  //   });
  // });

  // describe(`getStandardReportDetail`, () => {
  //   it(`should get Standard Report Detail`, () => {
  //     // Arrange
  //     const getStandardReportSpy = spyOn(apiHomeService, 'getStandardReport').and.callThrough();
  //     spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify({ SessionID: '123' }));

  //     // Act
  //     // service.getStandardReportDetail(1, 1);

  //     // Assert
  //     expect(getStandardReportSpy).toHaveBeenCalled();
  //   });
  // });

  // describe(`getUserReports`, () => {
  //   it(`should get User Reports`, () => {
  //     // Arrange
  //     const getUserProccessingReportsSpy = spyOn(apiHomeService, 'getUserProccessingReports').and.callThrough();
  //     spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify({ SessionID: '123' }));

  //     // Act
  //     // service.getUserReports();

  //     // Assert
  //     expect(getUserProccessingReportsSpy).toHaveBeenCalled();
  //   });
  // });
  
});
