import { HttpClient } from '@angular/common/http';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { PositioningService } from 'ngx-bootstrap/positioning';
import { ToastrModule } from 'ngx-toastr';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  PatientService as ApiPatientService,
  RDEService as ApiRDEService,
} from 'projects/cm-midas-api';
import { RdeService } from './rde.service';

describe('RdeService', () => {
  let service: RdeService;
  let http: HttpClient;
  let bsModalService: BsModalService;
  let apiRdeService: ApiRDEService;

  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ModalModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      providers: [
        BsModalService,
        ComponentLoaderFactory,
        PositioningService,
        ApiCoreService,
        ApiAuthService,
        ApiPatientService,
        ApiRDEService,
      ],
    })
  );

  beforeEach(() => {
    service = TestBed.inject(RdeService);
    http = TestBed.inject(HttpClient);
    bsModalService = TestBed.inject(BsModalService);
    apiRdeService = TestBed.inject(ApiRDEService);
  });

  it('should be created', () => {
    const service: RdeService = TestBed.inject(RdeService);
    expect(service).toBeTruthy();
  });

  /*describe(`showFormHeader`, () => {
    it(`should show Form Header`, () => {
      // Arrange
      const emitSpy = spyOn(service.notifyFormHeader, 'emit').and.callThrough();

      // Act
      service.showFormHeader(true);

      // Assert
      expect(emitSpy).toHaveBeenCalled();
    });
  });*/

/*  Xdescribe(`getFormList`, () => {
    it(`should get Form List`, () => {
      // Arrange
      // TO DO: UPDATE AS NEEDED FOR NEW API
      const getFormListSpy = spyOn(apiRdeService, 'getFormList').and.callThrough();

      // Act
      service.getFormList('test');

      // Assert
      expect(getFormListSpy).toHaveBeenCalled();
    });
  });
  */
/*
  Xdescribe(`removeSelectedPatient`, () => {
    it(`should set selectedPatient to null`, () => {
      // Arrange

      // Act
      service.removeSelectedPatient();

      // Assert
      expect(service.selectedPatient).toBeNull();
    });
  });

  xdescribe(`toggleTimeoutCheck`, () => {
    it(`should set timeoutKeepAlive to true`, () => {
      // Arrange

      // Act
      service.toggleTimeoutCheck();

      // Assert
      expect(service.timeoutKeepAlive).toEqual(true);
    });
  });
*/
  describe(`getAccess`, () => {
    it(`should return true if timeout has not expired and rde modules are allowed`, () => {
      // Arrange
      service.timeoutExpired = false;
      service.rdeAccess = true;
      // Act
      // Assert
      expect(service.getAccess()).toEqual(true);
    });

    it(`should return false if service has timed out`, () => {
      // Arrange
      service.timeoutExpired = true;
      service.rdeAccess = true;
      // Act
      // Assert
      expect(service.getAccess()).toEqual(false);
    });

    it(`should return false if no rde modules are allowed`, () => {
      // Arrange
      service.timeoutExpired = false;
      service.rdeAccess = false;
      // Act
      // Assert
      expect(service.getAccess()).toEqual(false);
    });
  });

  describe(`getAccess`, () => {
    it(`should return true if timeout has not expired and rde modules are allowed`, () => {
      // Arrange
      service.timeoutExpired = false;
      service.rdeAccess = true;
      // Act
      // Assert
      expect(service.getAccess()).toEqual(true);
    });

    it(`should return false if service has timed out`, () => {
      // Arrange
      service.timeoutExpired = true;
      service.rdeAccess = true;
      // Act
      // Assert
      expect(service.getAccess()).toEqual(false);
    });

    it(`should return false if no rde modules are allowed`, () => {
      // Arrange
      service.timeoutExpired = false;
      service.rdeAccess = false;
      // Act
      // Assert
      expect(service.getAccess()).toEqual(false);
    });
  });

 /* xdescribe(`closeAllModals Tests`, async () => {
    it(`should call getModalsCount without hide`, () => {
      // Arrange
      const getModalsCountSpy = spyOn(bsModalService, 'getModalsCount').and.returnValue(0);
      const hideSpy = spyOn(bsModalService, 'hide');
      // Act
      service.closeAllModals().toPromise();
      // Assert
      expect(getModalsCountSpy).toHaveBeenCalled();
      expect(hideSpy).toHaveBeenCalledTimes(0);
    });
    it(`should call getModalsCount with hide`, () => {
      // Arrange
      const getModalsCountSpy = spyOn(bsModalService, 'getModalsCount').and.returnValue(1);
      const hideSpy = spyOn(bsModalService, 'hide').and.callFake((val) => {});
      // Act
      service.closeAllModals().toPromise();
      // Assert
      expect(getModalsCountSpy).toHaveBeenCalled();
      expect(hideSpy).toHaveBeenCalled();
    });
  });*/
});
