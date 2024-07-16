import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';

import { RegistrationService } from './registration.service';
import { HttpClient } from '@angular/common/http';
import * as testData from 'src/app/cm-app/test-data/variables';
import { RegistrationService as ApiRegistrationService } from 'projects/cm-midas-api';

describe('RegistrationService', () => {
  let service: RegistrationService;
  let http: HttpClient;
  let apiRegistrationService: ApiRegistrationService;

  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [ApiRegistrationService],
    })
  );

  beforeEach(() => {
    service = TestBed.inject(RegistrationService);
    http = TestBed.inject(HttpClient);
    apiRegistrationService = TestBed.inject(ApiRegistrationService);
  });

  it('should be created', () => {
    const service: RegistrationService = TestBed.inject(RegistrationService);
    expect(service).toBeTruthy();
  });

  /*xdescribe(`getPatientRegistration`, () => {
    it(`should get Patient Registration`, () => {
      // Arrange
      const getPatientRegistrationSpy = spyOn(apiRegistrationService, 'getPatientRegistration').and.callThrough();

      // Act
      service.getPatientRegistration(1, 'REG');

      // Assert
      expect(getPatientRegistrationSpy).toHaveBeenCalled();
    });

    xit(`should get Patient Registration`, () => {
      // Arrange
      const getPatientRegistrationSpy = spyOn(apiRegistrationService, 'getPatientRegistration').and.callThrough();

      // Act
      service.getPatientRegistration(1, 'REGI');

      // Assert
      expect(getPatientRegistrationSpy).toHaveBeenCalled();
    });
  });
*/
  /*xdescribe(`savePatientRegistration`, () => {
    it(`should save Patient Registration`, () => {
      // Arrange
      const savePatientRegistrationSpy = spyOn(apiRegistrationService, 'savePatientRegistration').and.callThrough();
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(testData.midasUser));

      // Act
      service.savePatientRegistration({}, null);

      // Assert
      expect(savePatientRegistrationSpy).toHaveBeenCalled();
    });
  });*/

  /* xdescribe(`duplicateUniversalIDCheck`, () => {
    it(`should see if the universal ID already exists on another patient`, () => {
      // Arrange
      const duplicateUIDCheckSpy = spyOn(apiRegistrationService, 'duplicateUIDCheck').and.callThrough();

      // Act
      service.duplicateUniversalIDCheck(1, 'test');

      // Assert
      expect(duplicateUIDCheckSpy).toHaveBeenCalled();
    });
  });
*/
  describe(`getIDTypes`, () => {
    it(`should get ID Types`, () => {
      // Arrange
      const getIdTypesSpy = spyOn(apiRegistrationService, 'getIdTypes').and.callThrough();

      // Act
      service.getIDTypes();

      // Assert
      expect(getIdTypesSpy).toHaveBeenCalled();
    });
  });
  /*
  xdescribe(`getIdValidation`, () => {
    it(`should return the validation of IDs`, () => {
      // Arrange
      const validateIDsSpy = spyOn(apiRegistrationService, 'validateIDs').and.callThrough();
      const idPayload = [
        {
          PatientIDNumber: 'd',
          PatientIDType: {
            OID: 30,
            Name: 'ARS',
            Code: '9',
          },
        },
        {
          Facility: {
            OID: 1,
            Name: 'Midas General Hospital',
            Code: 'MGH',
          },
          PatientIDNumber: '4645',
          PatientIDType: {
            OID: 2,
            Name: 'MRN',
            Code: 'MRN',
          },
        },
      ];

      // Act
      service.getIdValidation([]);

      // Assert
      expect(validateIDsSpy).toHaveBeenCalled();
    });
  });
  */
});
