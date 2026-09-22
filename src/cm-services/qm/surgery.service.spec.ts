import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { of } from 'rxjs';

import {
  DictTerm,
  MidasFunctions,
  QMService as ApiQMService,
  Surgery,
  SurgeryExtendedScreenTuple,
  UserFormForm,
} from 'projects/cm-midas-api';

import { SurgeryService } from './surgery.service';
import { LockingService } from '../core/locking.service';

/**
 * Surgery wrapper service — thin pass-through onto the SE/SI-gated QM controller endpoints.
 *
 * The behaviours worth testing are the ones the wrapper OWNS rather than forwards:
 *   - `getSurgery` derives the inquiry boolean from the function code (SI ⇒ true), so a read-only
 *     code can never accidentally take a lock.
 *   - `saveSurgery` builds the request tuple (Data / ExtScreenData / SaveOnly) and defaults SaveOnly.
 *   - `getNnis` forwards `isICD9` with NO default — false for Surgery Procedures, true for
 *     Encounter Procedures; a defaulted flag would silently score half the rows against the wrong
 *     code system.
 *   - `removeLock` is a guarded no-op on a falsy lock id.
 */
describe('SurgeryService', () => {
  let service: SurgeryService;
  let apiQMServiceMock: jasmine.SpyObj<ApiQMService>;
  let lockingServiceMock: jasmine.SpyObj<LockingService>;

  const tuple = { Data: { OID: 55 } as Surgery, ExtScreenData: null } as SurgeryExtendedScreenTuple;

  beforeEach(() => {
    apiQMServiceMock = jasmine.createSpyObj('ApiQMService', [
      'getSurgery',
      'setSurgery',
      'buildSurgeryProcedureLookup',
      'getSurgeryNnis',
      'getSurgerySpecialty',
    ]);
    apiQMServiceMock.getSurgery.and.returnValue(of(tuple) as never);
    apiQMServiceMock.setSurgery.and.returnValue(of(55) as never);
    apiQMServiceMock.buildSurgeryProcedureLookup.and.returnValue(of(true) as never);
    apiQMServiceMock.getSurgeryNnis.and.returnValue(of('2') as never);
    apiQMServiceMock.getSurgerySpecialty.and.returnValue(of({ OID: 7, Code: 'ORTH', Name: 'Ortho' }) as never);

    lockingServiceMock = jasmine.createSpyObj('LockingService', ['removeLock']);

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        SurgeryService,
        { provide: ApiQMService, useValue: apiQMServiceMock },
        { provide: LockingService, useValue: lockingServiceMock },
      ],
    });

    service = TestBed.inject(SurgeryService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  // === getSurgery ===
  describe('getSurgery', () => {
    // Verifies the inquiry flag is DERIVED from the function code — SI is the read-only code.
    it('should pass inquiry true when the function code is SI', () => {
      service.getSurgery(456, 789, MidasFunctions.SI).subscribe();

      expect(apiQMServiceMock.getSurgery).toHaveBeenCalledWith(456, 789, true);
    });

    // Verifies the entry code takes the non-inquiry (locking) path.
    it('should pass inquiry false when the function code is SE', () => {
      service.getSurgery(456, 789, MidasFunctions.SE);

      expect(apiQMServiceMock.getSurgery).toHaveBeenCalledWith(456, 789, false);
    });

    // Verifies any other code is treated as entry, not inquiry (only SI is read-only).
    it('should pass inquiry false for a code that is not SI', () => {
      service.getSurgery(1, 2, MidasFunctions.IE);

      expect(apiQMServiceMock.getSurgery).toHaveBeenCalledWith(1, 2, false);
    });

    // Verifies the tuple is returned unchanged (no mapping in the wrapper).
    it('should return the tuple from the API untouched', (done) => {
      service.getSurgery(456, 789, MidasFunctions.SE).subscribe((result) => {
        expect(result).toBe(tuple);
        done();
      });
    });

    // Verifies a new (zero) episode OID still reaches the endpoint — the server allocates the case.
    it('should forward a zero episode OID for a new case', () => {
      service.getSurgery(456, 0, MidasFunctions.SE);

      expect(apiQMServiceMock.getSurgery).toHaveBeenCalledWith(456, 0, false);
    });
  });

  // === saveSurgery ===
  describe('saveSurgery', () => {
    const data = { OID: 55, DateOfSurgery: '08/13/2026' } as Surgery;
    const extScreenData = { RootField: { Fields: [] } } as UserFormForm;

    // Verifies the request tuple shape the controller expects.
    it('should build the request tuple from data, extScreenData and saveOnly', () => {
      service.saveSurgery(data, extScreenData, 1);

      expect(apiQMServiceMock.setSurgery).toHaveBeenCalledWith({
        Data: data,
        ExtScreenData: extScreenData,
        SaveOnly: 1,
      });
    });

    // Verifies the SaveOnly default (0 = save-and-close) when the caller omits it.
    it('should default saveOnly to 0 when not supplied', () => {
      service.saveSurgery(data, extScreenData);

      expect(apiQMServiceMock.setSurgery).toHaveBeenCalledWith({
        Data: data,
        ExtScreenData: extScreenData,
        SaveOnly: 0,
      });
    });

    // Verifies the saved OID passes straight through.
    it('should return the saved OID', (done) => {
      service.saveSurgery(data, extScreenData, 0).subscribe((oid) => {
        expect(oid).toBe(55);
        done();
      });
    });

    // Verifies a negative OID (a FAILURE) is returned as-is — the wrapper must not swallow it, the
    // caller is what raises "There was a problem with the save."
    it('should surface a negative OID rather than swallowing it', (done) => {
      apiQMServiceMock.setSurgery.and.returnValue(of(-1) as never);

      service.saveSurgery(data, extScreenData, 0).subscribe((oid) => {
        expect(oid).toBe(-1);
        done();
      });
    });

    // Verifies a null extended-screen payload is accepted (a form with no User Fields screen).
    it('should accept a null extScreenData payload', () => {
      service.saveSurgery(data, null, 1);

      expect(apiQMServiceMock.setSurgery).toHaveBeenCalledWith({
        Data: data,
        ExtScreenData: null,
        SaveOnly: 1,
      });
    });
  });

  // === buildProcedureLookup ===
  describe('buildProcedureLookup', () => {
    // Verifies the OIDs reach the session-lookup build in the right order.
    it('should call the API with the encounter and episode OIDs', () => {
      service.buildProcedureLookup(456, 789);

      expect(apiQMServiceMock.buildSurgeryProcedureLookup).toHaveBeenCalledWith(456, 789);
    });

    // Verifies true (the encounter has coded procedures ⇒ grid editable).
    it('should return true when the encounter has coded procedures', (done) => {
      service.buildProcedureLookup(456, 789).subscribe((hasProcs) => {
        expect(hasProcs).toBeTrue();
        done();
      });
    });

    // Verifies false (legacy bHasProcs = false ⇒ grid read-only and Add disabled).
    it('should return false when the encounter has no coded procedures', (done) => {
      apiQMServiceMock.buildSurgeryProcedureLookup.and.returnValue(of(false) as never);

      service.buildProcedureLookup(456, 789).subscribe((hasProcs) => {
        expect(hasProcs).toBeFalse();
        done();
      });
    });
  });

  // === getNnis ===
  describe('getNnis', () => {
    // Verifies all six arguments forward in the exact order SurgeryNNISGet declares them.
    it('should forward every scoring operand in order', () => {
      service.getNnis('1:30', 42, 3, 4, 5, false);

      expect(apiQMServiceMock.getSurgeryNnis).toHaveBeenCalledWith('1:30', 42, 3, 4, 5, false);
    });

    // Verifies isICD9 false — the Surgery Procedures grid's code system.
    it('should forward isICD9 false for the Surgery Procedures grid', () => {
      service.getNnis('1:30', 42, 3, 4, 5, false);

      expect(apiQMServiceMock.getSurgeryNnis.calls.mostRecent().args[5]).toBeFalse();
    });

    // Verifies isICD9 true — the Encounter Procedures grid's code system.
    it('should forward isICD9 true for the Encounter Procedures grid', () => {
      service.getNnis('1:30', 42, 3, 4, 5, true);

      expect(apiQMServiceMock.getSurgeryNnis.calls.mostRecent().args[5]).toBeTrue();
    });

    // Verifies the score is returned unmapped.
    it('should return the score string', (done) => {
      service.getNnis('1:30', 42, 3, 4, 5, false).subscribe((score) => {
        expect(score).toBe('2');
        done();
      });
    });

    // Verifies an empty score (incomplete operands) is still returned so the caller can write the
    // blank back onto the persisted row control (CF-018) rather than leaving a stale value.
    it('should return an empty score when the server cannot compute one', (done) => {
      apiQMServiceMock.getSurgeryNnis.and.returnValue(of('') as never);

      service.getNnis('', 42, 0, 0, 5, false).subscribe((score) => {
        expect(score).toBe('');
        done();
      });
    });
  });

  // === getSpecialtyForSurgeon ===
  describe('getSpecialtyForSurgeon', () => {
    // Verifies the surgeon OID reaches the endpoint.
    it('should call the API with the surgeon OID', () => {
      service.getSpecialtyForSurgeon(99);

      expect(apiQMServiceMock.getSurgerySpecialty).toHaveBeenCalledWith(99);
    });

    // Verifies the term is returned so the caller can decide whether to prefill.
    it('should return the surgeon default specialty term', (done) => {
      service.getSpecialtyForSurgeon(99).subscribe((term: DictTerm) => {
        expect(term.OID).toBe(7);
        done();
      });
    });

    // Verifies a surgeon with no default specialty comes back as a zero-OID term, not an error —
    // the caller checks `term?.OID` before prefilling.
    it('should return a zero-OID term when the surgeon has no default specialty', (done) => {
      apiQMServiceMock.getSurgerySpecialty.and.returnValue(of({ OID: 0, Code: '', Name: '' }) as never);

      service.getSpecialtyForSurgeon(99).subscribe((term: DictTerm) => {
        expect(term.OID).toBe(0);
        done();
      });
    });
  });

  // === removeLock ===
  describe('removeLock', () => {
    // Verifies a real lock id is released — the ONLY release mechanism on this form, since
    // SurgerySet has no SaveOnly parameter server-side (CF-024 / CF-027).
    it('should release the lock when a lock id is supplied', () => {
      service.removeLock(100);

      expect(lockingServiceMock.removeLock).toHaveBeenCalledWith(100);
    });

    // Verifies the falsy guard — lock id 0 means no lock was taken (a new case or inquiry launch).
    it('should not call the locking service when the lock id is 0', () => {
      service.removeLock(0);

      expect(lockingServiceMock.removeLock).not.toHaveBeenCalled();
    });

    // Verifies the guard covers null/undefined too.
    it('should not call the locking service when the lock id is null or undefined', () => {
      service.removeLock(null);
      service.removeLock(undefined);

      expect(lockingServiceMock.removeLock).not.toHaveBeenCalled();
    });
  });
});
