import { HttpClientTestingModule } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CommonPropertiesService } from './common-properties.service';
import { CoreService } from './core.service';
import { SessionStorageService } from './session-storage.service';
import { CoreService as ApiCoreService } from 'projects/cm-midas-api';

describe('CommonPropertiesService', () => {
  let service: CommonPropertiesService;
  let coreService: CoreService;
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [SessionStorageService, CoreService, CommonPropertiesService, ApiCoreService],
    });
    service = TestBed.inject(CommonPropertiesService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe(`getLoginCPTCopyrightNotice`, () => {
    it(`should get the Login CPT Copyright Notice observable string`, () => {
      // Arrange
      const getLoginCPTCopyrightNotice = spyOn(service, 'getLoginCPTCopyrightNotice').and.callThrough();

      // Act
      service.getLoginCPTCopyrightNotice();

      // Assert
      expect(getLoginCPTCopyrightNotice).toHaveBeenCalled();
    });
  });

  describe(`getModuleCPTCopyrightNotice`, () => {
    it(`should get the Module CPT Copyright Notice observable string`, () => {
      // Arrange
      const getModuleCPTCopyrightNotice = spyOn(service, 'getModuleCPTCopyrightNotice').and.callThrough();

      // Act
      service.getModuleCPTCopyrightNotice();

      // Assert
      expect(getModuleCPTCopyrightNotice).toHaveBeenCalled();
    });
  });
});
