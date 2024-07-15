import { HttpClient } from '@angular/common/http';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { BsModalService } from 'ngx-bootstrap/modal';
import { PositioningService } from 'ngx-bootstrap/positioning';
import { ToastrModule } from 'ngx-toastr';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  PatientService as ApiPatientService,
} from 'projects/cm-midas-api';
import { Patient } from 'src/app/cm-model/public-api';
import { PatientService } from 'src/app/cm-services/public-api';
import { AuthenticationService } from './authentication.service';

const patient: Patient = {
  Info: { EncounterOID: 0 },
  PrivacyProfileInfo: {},
};

const nonPatient: Patient = {
  Info: { EncounterOID: 1 },
  PrivacyProfileInfo: {},
};

describe('PatientService', () => {
  let service: PatientService;
  let http: HttpClient;
  let apiPatientService: ApiPatientService;

  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      providers: [
        AuthenticationService,
        BsModalService,
        ComponentLoaderFactory,
        PositioningService,
        ApiPatientService,
        ApiAuthService,
        ApiCoreService,
      ],
    })
  );

  beforeEach(() => {
    service = TestBed.inject(PatientService);
    http = TestBed.inject(HttpClient);
    apiPatientService = TestBed.inject(ApiPatientService);
  });

  it('should be created', () => {
    const service: PatientService = TestBed.inject(PatientService);
    expect(service).toBeTruthy();
  });

  describe(`isPatientSelected`, () => {
    it(`should determine if Patient is Selected`, () => {
      // Act
      service.setPatient(patient);

      // Assert
      expect(service.isPatientSelected()).toEqual(true);
    });
  });

  describe(`toggleExpansion`, () => {
    it(`should toggle Expansion`, () => {
      // Arrange
      service.expanded = false;

      // Act
      service.toggleExpansion();

      // Assert
      expect(service.expanded).toEqual(true);
    });
  });

  describe(`getPatient`, () => {
    it(`should get Patient`, () => {
      // Act
      service.setPatient(patient);

      // Assert
      expect(service.getPatient()).toEqual(patient);
    });
  });

  describe(`getNonPatientName`, () => {
    it(`should get Non Patient Name`, () => {
      // Act
      service.setNonPatient('test');

      // Assert
      expect(service.getNonPatientName()).toEqual('test');
    });
  });

  describe(`getPatientType`, () => {
    it(`should get Patient Type`, () => {
      // Act
      service.setPatient(nonPatient);

      // Assert
      expect(service.getPatientType()).toEqual('Encounter');
    });
  });

  xdescribe(`getLastPatient`, () => {
    it(`should get Last Patient`, () => {
      // Act
      service.setPatient(patient);

      // Assert
      expect(service.getLastPatient()).toEqual(patient);
    });
  });

  describe(`clearPatient`, () => {
    it(`should clear Patient`, () => {
      // Act
      service.clearPatient();

      // Assert
      expect(service.getPatient()).toEqual(null);
    });
  });

  describe(`getPatDemo`, () => {
    it(`should get Patient Demo`, () => {
      // Arrange
      const getPatientDemographicsSpy = spyOn(apiPatientService, 'getPatientDemographics').and.callThrough();

      // Act
      service.getPatDemo(1, 1);

      // Assert
      expect(getPatientDemographicsSpy).toHaveBeenCalled();
    });
  });

  describe(`lookUp`, () => {
    it(`should look up`, () => {
      // Arrange
      const getPatientInfoByParamsSpy = spyOn(apiPatientService, 'getPatientInfoByParams').and.callThrough();

      // Act
      service.lookUp({});

      // Assert
      expect(getPatientInfoByParamsSpy).toHaveBeenCalled();
    });
  });

  describe(`lookUpByFunction`, () => {
    it(`should look up by function`, () => {
      // Arrange
      const functionLookupSpy = spyOn(apiPatientService, 'functionLookup').and.callThrough();

      // Act
      service.lookUpByFunction('REG', 'test');

      // Assert
      expect(functionLookupSpy).toHaveBeenCalled();
    });
  });

  describe(`lookUpNext`, () => {
    it(`should look up next`, () => {
      // Arrange
      const nextSpy = spyOn(apiPatientService, 'next').and.callThrough();

      // Act
      service.lookUpNext();

      // Assert
      expect(nextSpy).toHaveBeenCalled();
    });
  });

  describe(`lookUpPrevious`, () => {
    it(`should look up previous`, () => {
      // Arrange
      const previousSpy = spyOn(apiPatientService, 'previous').and.callThrough();

      // Act
      service.lookUpPrevious();

      // Assert
      expect(previousSpy).toHaveBeenCalled();
    });
  });

  describe(`lookUpRecent`, () => {
    it(`should look up recent`, () => {
      // Arrange
      const recentSpy = spyOn(apiPatientService, 'recent').and.callThrough();

      // Act
      service.lookUpRecent();

      // Assert
      expect(recentSpy).toHaveBeenCalled();
    });
  });

  describe(`clearRecent`, () => {
    it(`should clear recent`, () => {
      // Arrange
      const clearRecentPatientsSpy = spyOn(apiPatientService, 'clearRecentPatients').and.callThrough();

      // Act
      service.clearRecent();

      // Assert
      expect(clearRecentPatientsSpy).toHaveBeenCalled();
    });
  });

  describe(`patientExplorerGet`, () => {
    it(`should look up the data for the Patient Explorer screen`, () => {
      // Arrange
      const exploreSpy = spyOn(apiPatientService, 'explore').and.callThrough();

      // Act
      service.patientExplorerGet(1);

      // Assert
      expect(exploreSpy).toHaveBeenCalled();
    });
  });

  describe(`patientExplorerGetDetails`, () => {
    it(`should look up the details for the Patient Explorer screen`, () => {
      // Arrange
      const detailsSpy = spyOn(apiPatientService, 'details').and.callThrough();

      // Act
      service.patientExplorerGetDetails(1, 0, 'test', 'test');

      // Assert
      expect(detailsSpy).toHaveBeenCalled();
    });
  });

  describe(`calculateMidasAge`, () => {
    it(`should calculate Midas Age`, () => {
      // Arrange

      // Act

      // Assert
      expect(service.calculateMidasAge('2020-03-15', '2020-03-25')).toEqual('');
    });
  });
});
