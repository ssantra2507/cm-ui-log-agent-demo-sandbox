import { TestBed } from '@angular/core/testing';
import { InfectionControlService as ApiInfectionControlService } from 'projects/cm-midas-api/api/infectionControl.service';
import {
  MicrobiologyResults,
  MicrobiologyResultsExtendedScreenTuple,
  MicroResultsList,
} from 'projects/cm-midas-api';
import { of, throwError } from 'rxjs';
import { MicrobiologyService } from './microbiology.service';

describe('MicrobiologyService', () => {
  let service: MicrobiologyService;

  // Every method is a pass-through to the generated API client, so the client is fully spied
  const apiServiceMock = {
    getMicroResults: jasmine.createSpy('getMicroResults'),
    getMicroResult: jasmine.createSpy('getMicroResult'),
    getMicroResultByID: jasmine.createSpy('getMicroResultByID'),
    getMicroResultByOID: jasmine.createSpy('getMicroResultByOID'),
    setMicroResult: jasmine.createSpy('setMicroResult'),
    getNextMicroResultID: jasmine.createSpy('getNextMicroResultID'),
  };

  beforeEach(() => {
    // Reset call history and restore synchronous emissions between tests
    apiServiceMock.getMicroResults.calls.reset();
    apiServiceMock.getMicroResult.calls.reset();
    apiServiceMock.getMicroResultByID.calls.reset();
    apiServiceMock.getMicroResultByOID.calls.reset();
    apiServiceMock.setMicroResult.calls.reset();
    apiServiceMock.getNextMicroResultID.calls.reset();

    apiServiceMock.getMicroResults.and.returnValue(of({ Results: [] } as MicroResultsList));
    apiServiceMock.getMicroResult.and.returnValue(of({} as MicrobiologyResultsExtendedScreenTuple));
    apiServiceMock.getMicroResultByID.and.returnValue(of({} as MicrobiologyResults));
    apiServiceMock.getMicroResultByOID.and.returnValue(of({ Results: [] } as MicroResultsList));
    apiServiceMock.setMicroResult.and.returnValue(of(true));
    apiServiceMock.getNextMicroResultID.and.returnValue(of('MR100'));

    TestBed.configureTestingModule({
      providers: [
        MicrobiologyService,
        { provide: ApiInfectionControlService, useValue: apiServiceMock },
      ],
    });

    service = TestBed.inject(MicrobiologyService);
  });

  // INITIAL STATE
  describe('INITIAL STATE', () => {
    // Verifies the root-provided service resolves from the injector
    it('should be created', () => {
      expect(service).toBeTruthy();
    });
  });

  describe('getMicroResults()', () => {
    // Verifies the encounter OID is forwarded to the API client (selection grid load)
    it('should call the API with the encounter OID', () => {
      service.getMicroResults(4242).subscribe();
      expect(apiServiceMock.getMicroResults).toHaveBeenCalledOnceWith(4242);
    });

    // Verifies the API's other fields (e.g. ErrorMessage) are preserved alongside the sorted Results
    it('should emit the result list returned by the API, sorted', () => {
      const list = {
        Results: [{ OID: 1, ResultID: 'MR001' }],
        ErrorMessage: '',
      } as unknown as MicroResultsList;
      apiServiceMock.getMicroResults.and.returnValue(of(list));

      let emitted: MicroResultsList | undefined;
      service.getMicroResults(1).subscribe((r) => (emitted = r));

      expect(emitted?.Results).toEqual(list.Results);
      expect(emitted?.ErrorMessage).toBe('');
    });

    // Verifies an empty encounter (boundary: OID 0) is still forwarded, not swallowed
    it('should forward an encounter OID of 0', () => {
      service.getMicroResults(0).subscribe();
      expect(apiServiceMock.getMicroResults).toHaveBeenCalledOnceWith(0);
    });

    // Verifies a response with no Results array falls back to an empty list instead of throwing
    it('should default Results to an empty array when the API omits it', () => {
      apiServiceMock.getMicroResults.and.returnValue(of({} as MicroResultsList));

      let emitted: MicroResultsList | undefined;
      service.getMicroResults(1).subscribe((r) => (emitted = r));

      expect(emitted?.Results).toEqual([]);
    });

    // Verifies results are reordered so the most recently created result is first (latest CreationDate/CreationTime)
    it('should sort results by CreationDate/CreationTime descending', () => {
      const list = {
        Results: [
          { OID: 1, CreationDate: '01/01/2026', CreationTime: '9:00 AM' },
          { OID: 2, CreationDate: '01/03/2026', CreationTime: '9:00 AM' },
          { OID: 3, CreationDate: '01/02/2026', CreationTime: '9:00 AM' },
        ],
      } as unknown as MicroResultsList;
      apiServiceMock.getMicroResults.and.returnValue(of(list));

      let emitted: MicroResultsList | undefined;
      service.getMicroResults(1).subscribe((r) => (emitted = r));

      expect(emitted?.Results?.map((r) => r.OID)).toEqual([2, 3, 1]);
    });

    // Verifies same-day results are ordered by CreationTime, not just CreationDate
    it('should sort results by CreationTime within the same CreationDate', () => {
      const list = {
        Results: [
          { OID: 1, CreationDate: '01/01/2026', CreationTime: '8:00 AM' },
          { OID: 2, CreationDate: '01/01/2026', CreationTime: '5:00 PM' },
          { OID: 3, CreationDate: '01/01/2026', CreationTime: '12:00 PM' },
        ],
      } as unknown as MicroResultsList;
      apiServiceMock.getMicroResults.and.returnValue(of(list));

      let emitted: MicroResultsList | undefined;
      service.getMicroResults(1).subscribe((r) => (emitted = r));

      expect(emitted?.Results?.map((r) => r.OID)).toEqual([2, 3, 1]);
    });

    // Verifies results with missing/unparseable creation timestamps sort last rather than throwing
    it('should sort results with missing CreationDate/CreationTime to the end', () => {
      const list = {
        Results: [
          { OID: 1, CreationDate: '', CreationTime: '' },
          { OID: 2, CreationDate: '01/01/2026', CreationTime: '9:00 AM' },
        ],
      } as unknown as MicroResultsList;
      apiServiceMock.getMicroResults.and.returnValue(of(list));

      let emitted: MicroResultsList | undefined;
      service.getMicroResults(1).subscribe((r) => (emitted = r));

      expect(emitted?.Results?.map((r) => r.OID)).toEqual([2, 1]);
    });

    // Verifies malformed/unparseable CreationDate values sort last instead of relying on the
    // implementation-defined behavior of `new Date(string)` (which can yield "Invalid Date")
    it('should sort results with a malformed CreationDate to the end', () => {
      const list = {
        Results: [
          { OID: 1, CreationDate: 'not-a-date', CreationTime: '9:00 AM' },
          { OID: 2, CreationDate: '01/01/2026', CreationTime: '9:00 AM' },
        ],
      } as unknown as MicroResultsList;
      apiServiceMock.getMicroResults.and.returnValue(of(list));

      let emitted: MicroResultsList | undefined;
      service.getMicroResults(1).subscribe((r) => (emitted = r));

      expect(emitted?.Results?.map((r) => r.OID)).toEqual([2, 1]);
    });

    // Verifies a malformed CreationTime is ignored (treated as midnight) rather than corrupting the sort
    it('should treat a malformed CreationTime as midnight rather than dropping the result', () => {
      const list = {
        Results: [
          { OID: 1, CreationDate: '01/01/2026', CreationTime: 'garbage' },
          { OID: 2, CreationDate: '01/01/2026', CreationTime: '1:00 AM' },
        ],
      } as unknown as MicroResultsList;
      apiServiceMock.getMicroResults.and.returnValue(of(list));

      let emitted: MicroResultsList | undefined;
      service.getMicroResults(1).subscribe((r) => (emitted = r));

      expect(emitted?.Results?.map((r) => r.OID)).toEqual([2, 1]);
    });

    // Verifies a missing CreationTime on an otherwise-valid CreationDate is treated as midnight
    // (the `time || ''` fallback), rather than only ever being exercised together with a missing/
    // malformed CreationDate (which short-circuits parseCreationTimestamp before the time is parsed)
    it('should treat a missing CreationTime as midnight when CreationDate is valid', () => {
      const list = {
        Results: [
          { OID: 1, CreationDate: '01/01/2026', CreationTime: undefined },
          { OID: 2, CreationDate: '01/01/2026', CreationTime: '1:00 AM' },
        ],
      } as unknown as MicroResultsList;
      apiServiceMock.getMicroResults.and.returnValue(of(list));

      let emitted: MicroResultsList | undefined;
      service.getMicroResults(1).subscribe((r) => (emitted = r));

      expect(emitted?.Results?.map((r) => r.OID)).toEqual([2, 1]);
    });

    // Verifies noon (12:00 PM) and midnight (12:00 AM) — the two hour-12 edge cases for 12-hour time — sort correctly
    it('should sort 12:00 AM before 12:00 PM on the same date', () => {
      const list = {
        Results: [
          { OID: 1, CreationDate: '01/01/2026', CreationTime: '12:00 PM' },
          { OID: 2, CreationDate: '01/01/2026', CreationTime: '12:00 AM' },
        ],
      } as unknown as MicroResultsList;
      apiServiceMock.getMicroResults.and.returnValue(of(list));

      let emitted: MicroResultsList | undefined;
      service.getMicroResults(1).subscribe((r) => (emitted = r));

      expect(emitted?.Results?.map((r) => r.OID)).toEqual([1, 2]);
    });

    // Verifies an empty Results array is handled without throwing
    it('should emit an empty Results array unchanged', () => {
      apiServiceMock.getMicroResults.and.returnValue(of({ Results: [] } as MicroResultsList));

      let emitted: MicroResultsList | undefined;
      service.getMicroResults(1).subscribe((r) => (emitted = r));

      expect(emitted?.Results).toEqual([]);
    });

    // Verifies a missing Results property (undefined) does not throw when sorting
    it('should default a missing Results property to an empty array', () => {
      apiServiceMock.getMicroResults.and.returnValue(of({} as MicroResultsList));

      let emitted: MicroResultsList | undefined;
      service.getMicroResults(1).subscribe((r) => (emitted = r));

      expect(emitted?.Results).toEqual([]);
    });
  });

  describe('getMicroResult()', () => {
    // Verifies all three args reach the API for the ext-screen + lock fetch
    it('should call the API with encounter OID, OID and inquiry mode', () => {
      service.getMicroResult(10, 20, true).subscribe();
      expect(apiServiceMock.getMicroResult).toHaveBeenCalledOnceWith(10, 20, true);
    });

    // Verifies the optional inquiryMode arg is passed as undefined when omitted
    // (entry mode MICE — the API client applies its own default)
    it('should pass undefined inquiry mode when omitted', () => {
      service.getMicroResult(10, 20).subscribe();
      expect(apiServiceMock.getMicroResult).toHaveBeenCalledOnceWith(10, 20, undefined);
    });

    // Verifies explicit entry mode (false) is forwarded rather than dropped
    it('should forward inquiry mode false', () => {
      service.getMicroResult(10, 20, false).subscribe();
      expect(apiServiceMock.getMicroResult).toHaveBeenCalledOnceWith(10, 20, false);
    });

    // Verifies OID 0 (a brand-new, unsaved result) is forwarded — 0 must not be treated as absent
    it('should forward an OID of 0 for a new result', () => {
      service.getMicroResult(10, 0, false).subscribe();
      expect(apiServiceMock.getMicroResult).toHaveBeenCalledOnceWith(10, 0, false);
    });

    // Verifies the extended-screen tuple (entity + user fields + lock) passes through intact
    it('should emit the extended screen tuple returned by the API', () => {
      const tuple = {
        Entity: { OID: 20, ResultID: 'MR020', LockID: 77 },
      } as unknown as MicrobiologyResultsExtendedScreenTuple;
      apiServiceMock.getMicroResult.and.returnValue(of(tuple));

      let emitted: MicrobiologyResultsExtendedScreenTuple | undefined;
      service.getMicroResult(10, 20).subscribe((r) => (emitted = r));

      expect(emitted).toBe(tuple);
    });
  });

  describe('getMicroResultByID()', () => {
    // Verifies the string Result ID is forwarded (uniqueness check on ID entry)
    it('should call the API with the result id', () => {
      service.getMicroResultByID('MR001').subscribe();
      expect(apiServiceMock.getMicroResultByID).toHaveBeenCalledOnceWith('MR001');
    });

    // Verifies an empty id is still forwarded rather than short-circuited
    it('should forward an empty result id', () => {
      service.getMicroResultByID('').subscribe();
      expect(apiServiceMock.getMicroResultByID).toHaveBeenCalledOnceWith('');
    });

    // Verifies the located result passes through to the caller
    it('should emit the result returned by the API', () => {
      const result = { OID: 5, ResultID: 'MR001' } as unknown as MicrobiologyResults;
      apiServiceMock.getMicroResultByID.and.returnValue(of(result));

      let emitted: MicrobiologyResults | undefined;
      service.getMicroResultByID('MR001').subscribe((r) => (emitted = r));

      expect(emitted).toBe(result);
    });
  });

  describe('getMicroResultByOID()', () => {
    // Verifies both args are forwarded for the traverse-by-OID lookup
    it('should call the API with encounter OID and OID', () => {
      service.getMicroResultByOID(11, 22).subscribe();
      expect(apiServiceMock.getMicroResultByOID).toHaveBeenCalledOnceWith(11, 22);
    });

    // Verifies the returned list passes through
    it('should emit the result list returned by the API', () => {
      const list = { Results: [{ OID: 22 }] } as unknown as MicroResultsList;
      apiServiceMock.getMicroResultByOID.and.returnValue(of(list));

      let emitted: MicroResultsList | undefined;
      service.getMicroResultByOID(11, 22).subscribe((r) => (emitted = r));

      expect(emitted).toBe(list);
    });
  });

  describe('setMicroResult()', () => {
    // Verifies the save payload (entity + user fields) is forwarded unchanged
    it('should call the API with the payload', () => {
      const payload = {
        Entity: { OID: 1, ResultID: 'MR001' },
      } as unknown as MicrobiologyResultsExtendedScreenTuple;

      service.setMicroResult(payload).subscribe();

      expect(apiServiceMock.setMicroResult).toHaveBeenCalledOnceWith(payload);
    });

    // Verifies a successful save result is propagated
    it('should emit true when the save succeeds', () => {
      apiServiceMock.setMicroResult.and.returnValue(of(true));

      let emitted: boolean | undefined;
      service.setMicroResult({} as MicrobiologyResultsExtendedScreenTuple).subscribe((r) => (emitted = r));

      expect(emitted).toBeTrue();
    });

    // Verifies a failed save is propagated as false rather than being masked
    it('should emit false when the save fails', () => {
      apiServiceMock.setMicroResult.and.returnValue(of(false));

      let emitted: boolean | undefined;
      service.setMicroResult({} as MicrobiologyResultsExtendedScreenTuple).subscribe((r) => (emitted = r));

      expect(emitted).toBeFalse();
    });
  });

  describe('getNextMicroResultID()', () => {
    // Verifies the no-arg call reaches the API (auto-generated ID for a new result)
    it('should call the API with no arguments', () => {
      service.getNextMicroResultID().subscribe();
      expect(apiServiceMock.getNextMicroResultID).toHaveBeenCalledTimes(1);
      expect(apiServiceMock.getNextMicroResultID).toHaveBeenCalledWith();
    });

    // Verifies the generated ID is passed through
    it('should emit the generated id', () => {
      apiServiceMock.getNextMicroResultID.and.returnValue(of('MR999'));

      let emitted: string | undefined;
      service.getNextMicroResultID().subscribe((r) => (emitted = r));

      expect(emitted).toBe('MR999');
    });
  });

  // ERROR HANDLING
  describe('ERROR HANDLING', () => {
    // Verifies API errors are not swallowed by the wrapper — the caller still sees them
    it('should propagate an API error to the subscriber', () => {
      const failure = new Error('API down');
      apiServiceMock.getMicroResults.and.returnValue(throwError(() => failure));

      let caught: unknown;
      service.getMicroResults(1).subscribe({ error: (e) => (caught = e) });

      expect(caught).toBe(failure);
    });
  });
});
