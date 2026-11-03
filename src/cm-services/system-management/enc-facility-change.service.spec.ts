import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { EncFacilityChangeDataService } from './enc-facility-change.service';
import { ChangeEncounterFacilityCommand, ChangeEncounterFacilityResult, EncFacilityChange } from 'projects/cm-midas-api';
import { EncFacilityChangeService as ApiEncFacilityChangeService } from 'projects/cm-midas-api/api/encFacilityChange.service';

describe('EncFacilityChangeDataService', () => {
  let service: EncFacilityChangeDataService;

  const mockApiEncFacilityChangeService = {
    getEncounterForFacilityChange: jasmine.createSpy('getEncounterForFacilityChange').and.returnValue(of({} as EncFacilityChange)),
    changeEncounterFacility: jasmine
      .createSpy('changeEncounterFacility')
      .and.returnValue(of({ Succeeded: true, Message: '' } as ChangeEncounterFacilityResult)),
    releaseEncounterFacilityChangeLock: jasmine.createSpy('releaseEncounterFacilityChangeLock').and.returnValue(of(true)),
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [EncFacilityChangeDataService, { provide: ApiEncFacilityChangeService, useValue: mockApiEncFacilityChangeService }],
    });
    service = TestBed.inject(EncFacilityChangeDataService);

    Object.values(mockApiEncFacilityChangeService).forEach((spy) => (spy as jasmine.Spy).calls.reset());
    mockApiEncFacilityChangeService.getEncounterForFacilityChange.and.returnValue(of({} as EncFacilityChange));
    mockApiEncFacilityChangeService.changeEncounterFacility.and.returnValue(
      of({ Succeeded: true, Message: '' } as ChangeEncounterFacilityResult)
    );
    mockApiEncFacilityChangeService.releaseEncounterFacilityChangeLock.and.returnValue(of(true));
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('getEncounter', () => {
    // Named `getEncounter` on the wrapper but delegates to the generated client's longer method name.
    it('should call apiEncFacilityChangeService.getEncounterForFacilityChange with the encounter OID', () => {
      service.getEncounter(123);
      expect(mockApiEncFacilityChangeService.getEncounterForFacilityChange).toHaveBeenCalledWith(123);
    });

    // The wrapper is a thin pass-through: the emitted value must be exactly the API's response.
    it('should return the response emitted by the API client', (done) => {
      const payload: EncFacilityChange = { LockID: 5, LockMessage: '' };
      mockApiEncFacilityChangeService.getEncounterForFacilityChange.and.returnValue(of(payload));

      service.getEncounter(123).subscribe((result) => {
        expect(result).toBe(payload);
        done();
      });
    });

    // encounterOID of 0 is still forwarded as-is — validation is the caller's/controller's job, not this wrapper's.
    it('should forward a zero encounter OID without altering it', () => {
      service.getEncounter(0);
      expect(mockApiEncFacilityChangeService.getEncounterForFacilityChange).toHaveBeenCalledWith(0);
    });
  });

  describe('changeFacility', () => {
    // The full command object (EncounterOID/NewFacilityOID/CurrentFacilityOID/LockID) must reach the
    // API client unchanged — this wrapper adds no transformation.
    it('should call apiEncFacilityChangeService.changeEncounterFacility with the full command', () => {
      const command: ChangeEncounterFacilityCommand = {
        EncounterOID: 1,
        NewFacilityOID: 2,
        CurrentFacilityOID: 3,
        LockID: 99,
      };

      service.changeFacility(command);

      expect(mockApiEncFacilityChangeService.changeEncounterFacility).toHaveBeenCalledWith(command);
    });

    it('should return the ChangeEncounterFacilityResult emitted by the API client', (done) => {
      const result: ChangeEncounterFacilityResult = { Succeeded: false, Message: 'New Facility must be different from Current Facility.' };
      mockApiEncFacilityChangeService.changeEncounterFacility.and.returnValue(of(result));

      service
        .changeFacility({ EncounterOID: 1, NewFacilityOID: 2, CurrentFacilityOID: 3, LockID: 99 })
        .subscribe((response) => {
          expect(response).toBe(result);
          done();
        });
    });
  });

  describe('releaseLock', () => {
    // Named `releaseLock` on the wrapper but delegates to the API client's `releaseEncounterFacilityChangeLock`.
    it('should call apiEncFacilityChangeService.releaseEncounterFacilityChangeLock with the lock id', () => {
      service.releaseLock(42);
      expect(mockApiEncFacilityChangeService.releaseEncounterFacilityChangeLock).toHaveBeenCalledWith(42);
    });

    // A 0/already-released id is still forwarded — the server treats it as a no-op, not this wrapper.
    it('should forward a zero lock id without altering it', () => {
      service.releaseLock(0);
      expect(mockApiEncFacilityChangeService.releaseEncounterFacilityChangeLock).toHaveBeenCalledWith(0);
    });

    it('should return the boolean emitted by the API client', (done) => {
      mockApiEncFacilityChangeService.releaseEncounterFacilityChangeLock.and.returnValue(of(false));

      service.releaseLock(42).subscribe((result) => {
        expect(result).toBeFalse();
        done();
      });
    });
  });
});
