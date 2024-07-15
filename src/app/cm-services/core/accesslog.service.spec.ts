import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { AccessLogService } from 'src/app/cm-services/public-api';
import { GetDefaultAccessLog } from 'src/app/cm-model/public-api';
import { HttpClient } from '@angular/common/http';
import { CoreService as ApiCoreService } from 'projects/cm-midas-api';

describe('AccessLogService', () => {
  let service: AccessLogService;
  let http: HttpClient;
  let apiCoreService: ApiCoreService;

  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [ApiCoreService],
    })
  );

  beforeEach(() => {
    service = TestBed.inject(AccessLogService);
    http = TestBed.inject(HttpClient);
    apiCoreService = TestBed.inject(ApiCoreService);
  });

  it('should be created', () => {
    const service: AccessLogService = TestBed.inject(AccessLogService);
    expect(service).toBeTruthy();
  });

  describe(`accessLogAdd`, () => {
    it(`should set Access Log`, () => {
      // Arrange
      const postSpy = spyOn(apiCoreService, 'addAccessLog').and.callThrough();

      // Act
      const accessLog = GetDefaultAccessLog();
      service.addAuditLog(accessLog);

      // Assert
      expect(postSpy).toHaveBeenCalled();
    });
  });
});
