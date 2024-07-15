import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';

import { RiskEventService } from 'src/app/cm-services/public-api';
import { HttpClient } from '@angular/common/http';
import * as TestData from 'src/app/cm-app/test-data/variables';
import { CoreService, RiskService as apiRiskService } from 'projects/cm-midas-api';

xdescribe('RiskEventService', () => {
  let service: RiskEventService;
  let http: HttpClient;
  let coreService: CoreService;

  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [apiRiskService],
    })
  );

  beforeEach(() => {
    service = TestBed.inject(RiskEventService);
    coreService = TestBed.inject(CoreService);
    http = TestBed.inject(HttpClient);
  });

  it('should be created', () => {
    const service: RiskEventService = TestBed.inject(RiskEventService);
    expect(service).toBeTruthy();
  });

  describe(`getRiskEvent`, () => {
    it(`should get Risk Event`, () => {
      // Arrange
      const getSpy = spyOn(http, 'get').and.callThrough();

      // Act
      service.getRiskEvent(0, 0, 'REG', 'test');

      // Assert
      expect(getSpy).toHaveBeenCalled();
    });

    it(`should get Risk Event`, () => {
      // Arrange
      const getSpy = spyOn(http, 'get').and.callThrough();

      // Act
      service.getRiskEvent(0, 0, 'RI', 'test');

      // Assert
      expect(getSpy).toHaveBeenCalled();
    });
  });

  describe(`getSecureComment`, () => {
    it(`should get Secure Comment`, () => {
      // Arrange
      const getSpy = spyOn(http, 'get').and.callThrough();

      // Act
      coreService.getSecureCommentInfo('test');

      // Assert
      expect(getSpy).toHaveBeenCalled();
    });
  });

  describe(`saveRiskEvent`, () => {
    it(`should save Risk Event`, () => {
      // Arrange
      const postSpy = spyOn(http, 'post').and.callThrough();

      // Act
      service.saveRiskEvent({}, null);

      // Assert
      expect(postSpy).toHaveBeenCalled();
    });
  });

  describe(`createIncident`, () => {
    it(`should create Incident`, () => {
      // Arrange
      const postSpy = spyOn(http, 'post').and.callThrough();

      // Act
      service.createIncident('test');

      // Assert
      expect(postSpy).toHaveBeenCalled();
    });
  });

  describe(`deleteEpisode`, () => {
    it(`should delete Episode`, () => {
      // Arrange
      const postSpy = spyOn(http, 'post').and.callThrough();

      // Act
      service.deleteEpisode(TestData.riskEvent, true);
      service.deleteEpisode(TestData.riskEvent, false);

      // Assert
      expect(postSpy).toHaveBeenCalled();
    });
  });
});
