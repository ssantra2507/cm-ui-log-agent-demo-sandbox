import { HttpClientTestingModule } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { LockingService } from 'src/app/cm-services/public-api';
import { HttpClient } from '@angular/common/http';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HomeService as ApiHomeService,
  FocusService as ApiFocusService,
  PatientService as ApiPatientService,
  RDEService as ApiRDEService,
} from 'projects/cm-midas-api';

describe('LockingService', () => {
  let service: LockingService;
  let http: HttpClient;
  let apiCoreService: ApiCoreService;

  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [ApiCoreService],
    })
  );

  beforeEach(() => {
    service = TestBed.inject(LockingService);
    http = TestBed.inject(HttpClient);
    apiCoreService = TestBed.inject(ApiCoreService);
  });

  it('should be created', () => {
    const service: LockingService = TestBed.inject(LockingService);
    expect(service).toBeTruthy();
  });

  describe(`removeLock`, () => {
    it(`should remove Lock`, () => {
      // Arrange
      const unlockFunctionSpy = spyOn(apiCoreService, 'unlockFunction').and.callThrough();

      // Act
      service.removeLock(1);

      // Assert
      expect(unlockFunctionSpy).toHaveBeenCalled();
    });
  });

  describe(`lockCheck`, () => {
    it(`should lock Check`, () => {
      // Arrange
      const checkLockInfoSpy = spyOn(apiCoreService, 'checkLockInfo').and.callThrough();

      // Act
      service.lockCheck('test', 0, 0, 0);

      // Assert
      expect(checkLockInfoSpy).toHaveBeenCalled();
    });
  });

  describe(`getFocusLockedTitle`, () => {
    it(`should return Record is Locked`, () => {
      // Arrange
      let lockMessage = 'Focus definition for TEST';

      // Act
      lockMessage = service.getFocusLockedTitle(lockMessage);

      // Assert
      expect(lockMessage).toEqual('Record is Locked');
    });

    it(`should return Event is Locked`, () => {
      // Arrange
      let lockMessage = 'Record currently being processed by TEST,USER ';

      // Act
      lockMessage = service.getFocusLockedTitle(lockMessage);

      // Assert
      expect(lockMessage).toEqual('Event is Locked');
    });
  });

  describe(`getFocusLockedMessage`, () => {
    it(`should NOT transform locked message`, () => {
      // Arrange
      let lockMessage = 'Focus definition for TEST';

      // Act
      lockMessage = service.getFocusLockedMessage(lockMessage);

      // Assert
      expect(lockMessage).toEqual('Focus definition for TEST');
    });

    it(`should transform locked message`, () => {
      // Arrange
      let lockMessage = 'Record currently being processed by TEST,USER ';

      // Act
      lockMessage = service.getFocusLockedMessage(lockMessage);

      // Assert
      expect(lockMessage).toEqual(
        '(Locked by TEST,USER)<br />New Events cannot be created while Events for the same Patient or<br />Process are locked for Editing.<br /><br />Please try again later.'
      );
    });
  });
});
