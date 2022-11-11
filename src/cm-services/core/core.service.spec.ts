import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { CoreService } from './core.service';
import { HttpClient } from '@angular/common/http';
import { UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import {
  CoreService as ApiCoreService,
  UserFormFieldData,
  UserFormForm,
  UserFormGetParams,
} from 'projects/cm-midas-api';

describe('CoreService', () => {
  let service: CoreService;
  let http: HttpClient;
  let apiCoreService: ApiCoreService;

  beforeEach(() => TestBed.configureTestingModule({ imports: [HttpClientTestingModule], providers: [ApiCoreService] }));

  beforeEach(() => {
    service = TestBed.inject(CoreService);
    http = TestBed.inject(HttpClient);
    apiCoreService = TestBed.inject(ApiCoreService);
  });

  it('should be created', () => {
    const service: CoreService = TestBed.inject(CoreService);
    expect(service).toBeTruthy();
  });

  describe(`loadPayerRequirement`, () => {
    it(`should load Payer Requirement`, () => {
      // Arrange
      const getPayerRequirementsSpy = spyOn(apiCoreService, 'getPayerRequirements').and.callThrough();

      // Act
      service.loadPayerRequirement(0, 0);

      // Assert
      expect(getPayerRequirementsSpy).toHaveBeenCalled();
    });
  });

  describe(`extendedScreenGet`, () => {
    it(`should do extended Screen Get`, () => {
      // Arrange
      const getExtendedScreenSpy = spyOn(apiCoreService, 'getExtendedScreen').and.callThrough();

      // Act
      service.extendedScreenGet('test');

      // Assert
      expect(getExtendedScreenSpy).toHaveBeenCalled();
    });
  });

  describe(`saveExtendedScreen`, () => {
    it(`should save Extended Screen`, () => {
      // Arrange
      const saveExtendedScreenSpy = spyOn(apiCoreService, 'saveExtendedScreen').and.callThrough();

      // Act
      service.saveExtendedScreen({});

      // Assert
      expect(saveExtendedScreenSpy).toHaveBeenCalled();
    });
  });

  describe(`CoreService - cleanupSecureCommentsFrom`, () => {
    it(`null test`, () => {
      // Act
      service.cleanupSecureCommentsFrom(null);
    });
    it(`undefined test`, () => {
      // Act
      service.cleanupSecureCommentsFrom(undefined);
    });
    it(`screenData - Default test`, () => {
      let screenData: any;
      // Act
      service.cleanupSecureCommentsFrom(screenData);
    });
    it(`screenData.Data - null test`, () => {
      let screenData = { Data: null };
      // Act
      service.cleanupSecureCommentsFrom(screenData);
    });
    it(`screenData.Data - undefined test`, () => {
      let screenData = { Data: undefined };
      // Act
      service.cleanupSecureCommentsFrom(screenData);
    });
    it(`screenData.Data - empty array test`, () => {
      let screenData = { Data: [] };
      // Act
      service.cleanupSecureCommentsFrom(screenData);
    });
    it(`screenData.Data - array with null test`, () => {
      let screenData = {
        Data: [null],
      };
      // Act
      service.cleanupSecureCommentsFrom(screenData);
    });
    it(`screenData.Data - array with undefined test`, () => {
      let screenData = {
        Data: [undefined],
      };
      // Act
      service.cleanupSecureCommentsFrom(screenData);
    });
    it(`screenData.Data - DisplayValue - null`, () => {
      let screenData = {
        Data: [
          {
            DisplayValue: null,
          },
        ],
      };
      // Act
      service.cleanupSecureCommentsFrom(screenData);
      expect(screenData.Data[0].DisplayValue).toEqual(null);
    });
    it(`screenData.Data - DisplayValue - null`, () => {
      let screenData = {
        Data: [
          {
            DisplayValue: undefined,
          },
        ],
      };
      // Act
      service.cleanupSecureCommentsFrom(screenData);
      expect(screenData.Data[0].DisplayValue).toEqual(undefined);
    });
    it(`screenData.Data - DisplayValue - null`, () => {
      let screenData = {
        Data: [
          {
            DisplayValue: '',
          },
        ],
      };
      // Act
      service.cleanupSecureCommentsFrom(screenData);
      expect(screenData.Data[0].DisplayValue).toEqual('');
    });
    it(`screenData.Data - DisplayValue - null`, () => {
      let screenData = {
        Data: [
          {
            DisplayValue: '',
          },
        ],
      };
      // Act
      service.cleanupSecureCommentsFrom(screenData);
      expect(screenData.Data[0].DisplayValue).toEqual('');
    });
    it(`screenData.Data - DisplayValue - null`, () => {
      let screenData = {
        Data: [
          {
            DisplayValue: '\u0004',
          },
        ],
      };
      // Act
      service.cleanupSecureCommentsFrom(screenData);
      expect(screenData.Data[0].DisplayValue).toEqual('');
    });
    it(`screenData.Data - DisplayValue - null`, () => {
      let screenData = {
        Data: [
          {
            DisplayValue: '\u0004test',
          },
        ],
      };
      // Act
      service.cleanupSecureCommentsFrom(screenData);
      expect(screenData.Data[0].DisplayValue).toEqual('test');
    });
  });

  describe(`userHasSecurityForPatient`, () => {
    it(`should do check user security for patient`, () => {
      // Arrange
      const userHasSecurityForPatientSpy = spyOn(apiCoreService, 'userHasSecurityForPatient').and.callThrough();

      // Act
      service.userHasSecurityForPatient('RE', 1234);

      // Assert
      expect(userHasSecurityForPatientSpy).toHaveBeenCalled();
    });
  });

  describe(`doesFocusEpisodeExist`, () => {
    it(`should check dictionary for OID`, () => {
      // Arrange
      const isFocusEpisodeExistsSpy = spyOn(apiCoreService, 'isFocusEpisodeExists').and.callFake(() => null);

      // Act
      service.doesFocusEpisodeExist(547, 1);

      // Assert
      expect(isFocusEpisodeExistsSpy).toHaveBeenCalled();
    });
  });

  describe(`doesFunctionEpisodeExist`, () => {
    it(`should check dictionary for OID`, () => {
      // Arrange
      const dictionaryExistsSpy = spyOn(apiCoreService, 'dictionaryExists').and.callFake(() => null);

      // Act
      service.doesFunctionEpisodeExist('RE', 123);

      // Assert
      expect(dictionaryExistsSpy).toHaveBeenCalled();
    });
  });

  describe(`getInvalidControlNames`, () => {
    it(`should return invalid controls`, () => {
      // Arrange
      let fb = new UntypedFormBuilder();
      let theForm: UntypedFormGroup = fb.group({
        test: ['', [Validators.required]],
        test2: ['', [Validators.required]],
      });
      // Act
      // Assert
      expect(service.getInvalidControlNames(theForm).length).toEqual(2);
    });
  });
});
