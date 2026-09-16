import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { EncMoveDataService } from './enc-move.service';
import { EncMove, MoveEncounterCommand, MoveEncounterResult } from 'projects/cm-midas-api';
import { EncMoveService as ApiEncMoveService } from 'projects/cm-midas-api/api/encMove.service';

describe('EncMoveDataService', () => {
  let service: EncMoveDataService;

  const mockApiEncMoveService = {
    getEncounter: jasmine.createSpy('getEncounter').and.returnValue(of({} as EncMove)),
    getDestinationPatient: jasmine.createSpy('getDestinationPatient').and.returnValue(of({} as EncMove)),
    moveEncounter: jasmine.createSpy('moveEncounter').and.returnValue(of({ Succeeded: true, Message: '' } as MoveEncounterResult)),
    releaseEncounterLock: jasmine.createSpy('releaseEncounterLock').and.returnValue(of(true)),
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [EncMoveDataService, { provide: ApiEncMoveService, useValue: mockApiEncMoveService }],
    });
    service = TestBed.inject(EncMoveDataService);

    Object.values(mockApiEncMoveService).forEach((spy) => (spy as jasmine.Spy).calls.reset());
    mockApiEncMoveService.getEncounter.and.returnValue(of({} as EncMove));
    mockApiEncMoveService.getDestinationPatient.and.returnValue(of({} as EncMove));
    mockApiEncMoveService.moveEncounter.and.returnValue(of({ Succeeded: true, Message: '' } as MoveEncounterResult));
    mockApiEncMoveService.releaseEncounterLock.and.returnValue(of(true));
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('getEncounter', () => {
    // Delegates to the generated client's getEncounter with the encounter OID, unmodified.
    it('should call apiEncMoveService.getEncounter with the encounter OID', () => {
      service.getEncounter(123);
      expect(mockApiEncMoveService.getEncounter).toHaveBeenCalledWith(123);
    });

    // The wrapper is a thin pass-through: the emitted value must be exactly the API's response.
    it('should return the response emitted by the API client', (done) => {
      const payload: EncMove = { LockID: 5, LockMessage: '' };
      mockApiEncMoveService.getEncounter.and.returnValue(of(payload));

      service.getEncounter(123).subscribe((result) => {
        expect(result).toBe(payload);
        done();
      });
    });

    // encounterOID of 0 is still forwarded as-is — validation is the caller's/controller's job, not this wrapper's.
    it('should forward a zero encounter OID without altering it', () => {
      service.getEncounter(0);
      expect(mockApiEncMoveService.getEncounter).toHaveBeenCalledWith(0);
    });
  });

  describe('getDestinationPatient', () => {
    // Delegates to the generated client's getDestinationPatient with the patient OID, unmodified.
    it('should call apiEncMoveService.getDestinationPatient with the patient OID', () => {
      service.getDestinationPatient(456);
      expect(mockApiEncMoveService.getDestinationPatient).toHaveBeenCalledWith(456);
    });

    it('should return the response emitted by the API client', (done) => {
      const payload: EncMove = { MRNTo: 'M1', PatientNameTo: 'Doe, John' };
      mockApiEncMoveService.getDestinationPatient.and.returnValue(of(payload));

      service.getDestinationPatient(456).subscribe((result) => {
        expect(result).toBe(payload);
        done();
      });
    });
  });

  describe('moveEncounter', () => {
    // The full command object (EncounterOID/DestinationPatientOID/SourcePatientOID/LockID) must reach
    // the API client unchanged — this wrapper adds no transformation.
    it('should call apiEncMoveService.moveEncounter with the full command', () => {
      const command: MoveEncounterCommand = {
        EncounterOID: 1,
        DestinationPatientOID: 2,
        SourcePatientOID: 3,
        LockID: 99,
      };

      service.moveEncounter(command);

      expect(mockApiEncMoveService.moveEncounter).toHaveBeenCalledWith(command);
    });

    it('should return the MoveEncounterResult emitted by the API client', (done) => {
      const result: MoveEncounterResult = { Succeeded: false, Message: 'Both patients are the same.' };
      mockApiEncMoveService.moveEncounter.and.returnValue(of(result));

      service.moveEncounter({ EncounterOID: 1, DestinationPatientOID: 2, SourcePatientOID: 3, LockID: 99 }).subscribe((response) => {
        expect(response).toBe(result);
        done();
      });
    });
  });

  describe('releaseLock', () => {
    // Named `releaseLock` on the wrapper but delegates to the API client's `releaseEncounterLock`.
    it('should call apiEncMoveService.releaseEncounterLock with the lock id', () => {
      service.releaseLock(42);
      expect(mockApiEncMoveService.releaseEncounterLock).toHaveBeenCalledWith(42);
    });

    // A 0/already-released id is still forwarded — the server treats it as a no-op, not this wrapper.
    it('should forward a zero lock id without altering it', () => {
      service.releaseLock(0);
      expect(mockApiEncMoveService.releaseEncounterLock).toHaveBeenCalledWith(0);
    });

    it('should return the boolean emitted by the API client', (done) => {
      mockApiEncMoveService.releaseEncounterLock.and.returnValue(of(false));

      service.releaseLock(42).subscribe((result) => {
        expect(result).toBeFalse();
        done();
      });
    });
  });
});
