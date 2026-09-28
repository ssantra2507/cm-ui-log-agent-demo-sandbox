import { TestBed } from '@angular/core/testing';
import {
  InfectionControl,
  InfectionControlExtendedScreenTuple,
  InfectionControlSiteParameter,
  InfectionService,
  Surgery,
  UserFormForm,
} from 'projects/cm-midas-api';
import { of, throwError } from 'rxjs';
import { LockingService } from '../core/locking.service';
import { InfectionControlService } from './infection-control.service';

describe('InfectionControlService', () => {
  let service: InfectionControlService;

  // Every method is a pass-through to the generated API client, so the client is fully spied
  const apiServiceMock = {
    getInfectionControl: jasmine.createSpy('getInfectionControl'),
    setInfectionControl: jasmine.createSpy('setInfectionControl'),
    getInfectionSiteParameter: jasmine.createSpy('getInfectionSiteParameter'),
    getInfectionComments: jasmine.createSpy('getInfectionComments'),
    getInfectionSurgery: jasmine.createSpy('getInfectionSurgery'),
    buildInfectionProcedureLookup: jasmine.createSpy('buildInfectionProcedureLookup'),
    getInfectionNnis: jasmine.createSpy('getInfectionNnis'),
    setInfectionFocusDate: jasmine.createSpy('setInfectionFocusDate'),
  };

  // The wrapper also injects LockingService (used only by removeLock)
  const lockingServiceMock = {
    removeLock: jasmine.createSpy('removeLock'),
  };

  beforeEach(() => {
    // Reset call history and restore synchronous emissions between tests
    Object.values(apiServiceMock).forEach((spy) => spy.calls.reset());
    lockingServiceMock.removeLock.calls.reset();

    apiServiceMock.getInfectionControl.and.returnValue(of({} as InfectionControlExtendedScreenTuple));
    apiServiceMock.setInfectionControl.and.returnValue(of(42));
    apiServiceMock.getInfectionSiteParameter.and.returnValue(of({} as InfectionControlSiteParameter));
    apiServiceMock.getInfectionComments.and.returnValue(of('some comment'));
    apiServiceMock.getInfectionSurgery.and.returnValue(of({} as Surgery));
    apiServiceMock.buildInfectionProcedureLookup.and.returnValue(of(true));
    apiServiceMock.getInfectionNnis.and.returnValue(of('2'));
    apiServiceMock.setInfectionFocusDate.and.returnValue(of(true));

    TestBed.configureTestingModule({
      providers: [
        InfectionControlService,
        { provide: InfectionService, useValue: apiServiceMock },
        { provide: LockingService, useValue: lockingServiceMock },
      ],
    });

    service = TestBed.inject(InfectionControlService);
  });

  // INITIAL STATE
  describe('INITIAL STATE', () => {
    // Verifies the root-provided service resolves from the injector
    it('should be created', () => {
      expect(service).toBeTruthy();
    });
  });

  describe('getInfectionControl()', () => {
    // 'II' (Infection Inquiry) is the only function code that opens the episode read-only, so it is
    // the one that must translate to inquiryMode = true on the wire
    it('should request inquiry mode for the II function code', () => {
      service.getInfectionControl(11, 22, 'II').subscribe();
      expect(apiServiceMock.getInfectionControl).toHaveBeenCalledOnceWith(11, 22, true);
    });

    // 'IE' (Infection Entry) is the editable counterpart — inquiryMode must stay false or the server
    // withholds the lock and the form silently opens read-only
    it('should not request inquiry mode for the IE function code', () => {
      service.getInfectionControl(11, 22, 'IE').subscribe();
      expect(apiServiceMock.getInfectionControl).toHaveBeenCalledOnceWith(11, 22, false);
    });

    // A 0 episode OID is how a brand-new episode is requested; it must be forwarded, not defaulted
    it('should forward a zero episode OID for a new episode', () => {
      service.getInfectionControl(11, 0, 'IE').subscribe();
      expect(apiServiceMock.getInfectionControl).toHaveBeenCalledOnceWith(11, 0, false);
    });

    // Verifies the episode + extended-screen tuple passes through untouched
    it('should emit the tuple returned by the API', () => {
      const tuple = { Data: { OID: 22 } as InfectionControl } as InfectionControlExtendedScreenTuple;
      apiServiceMock.getInfectionControl.and.returnValue(of(tuple));

      let emitted: InfectionControlExtendedScreenTuple | undefined;
      service.getInfectionControl(11, 22, 'IE').subscribe((r) => (emitted = r));

      expect(emitted).toBe(tuple);
    });
  });

  describe('saveInfectionControl()', () => {
    const data = { OID: 22 } as InfectionControl;
    const extScreenData = { EpisodeOID: 99 } as UserFormForm;

    // The three pieces are assembled into a single tuple body — a mis-keyed property would be
    // dropped server-side without any client-side error
    it('should post the episode, extended screen data and SaveOnly as one tuple', () => {
      service.saveInfectionControl(data, extScreenData, 1).subscribe();
      expect(apiServiceMock.setInfectionControl).toHaveBeenCalledOnceWith({
        Data: data,
        ExtScreenData: extScreenData,
        SaveOnly: 1,
      });
    });

    // save-and-close is the default path: omitting saveOnly must mean 0, not undefined, so the
    // server releases the lock rather than retaining it
    it('should default SaveOnly to 0 when the caller omits it', () => {
      service.saveInfectionControl(data, extScreenData).subscribe();
      expect(apiServiceMock.setInfectionControl).toHaveBeenCalledOnceWith({
        Data: data,
        ExtScreenData: extScreenData,
        SaveOnly: 0,
      });
    });

    // Verifies the saved episode OID passes through — the caller needs it to re-open a new episode
    it('should emit the episode OID returned by the API', () => {
      apiServiceMock.setInfectionControl.and.returnValue(of(777));

      let emitted: number | undefined;
      service.saveInfectionControl(data, extScreenData).subscribe((r) => (emitted = r));

      expect(emitted).toBe(777);
    });
  });

  describe('getSiteParameter()', () => {
    // The site parameter call is parameterless — anything forwarded here would be a bug
    it('should call the API with no arguments', () => {
      service.getSiteParameter().subscribe();
      expect(apiServiceMock.getInfectionSiteParameter).toHaveBeenCalledOnceWith();
    });

    // IsEntryAllowedByInfection drives the two-tier entry model and SurgeryDaysBack the surgery
    // lookup window, so both must survive the pass-through
    it('should emit the site parameters returned by the API', () => {
      const siteParameter = {
        IsEntryAllowedByInfection: true,
        SurgeryDaysBack: 30,
      } as InfectionControlSiteParameter;
      apiServiceMock.getInfectionSiteParameter.and.returnValue(of(siteParameter));

      let emitted: InfectionControlSiteParameter | undefined;
      service.getSiteParameter().subscribe((r) => (emitted = r));

      expect(emitted).toBe(siteParameter);
    });
  });

  describe('getInfectionComments()', () => {
    // Verifies the infection OID is forwarded for the comments sidebar fetch
    it('should call the API with the infection OID', () => {
      service.getInfectionComments(321).subscribe();
      expect(apiServiceMock.getInfectionComments).toHaveBeenCalledOnceWith(321);
    });

    // Verifies the comment text passes through
    it('should emit the comment text returned by the API', () => {
      apiServiceMock.getInfectionComments.and.returnValue(of('Contact isolation'));

      let emitted: string | undefined;
      service.getInfectionComments(321).subscribe((r) => (emitted = r));

      expect(emitted).toBe('Contact isolation');
    });

    // Verifies an empty comment string is propagated as-is
    it('should emit an empty string when there is no comment', () => {
      apiServiceMock.getInfectionComments.and.returnValue(of(''));

      let emitted: string | undefined;
      service.getInfectionComments(321).subscribe((r) => (emitted = r));

      expect(emitted).toBe('');
    });
  });

  describe('getSurgery()', () => {
    // skipLock mirrors legacy's `SurgeryGet(..., Not mbSurgEntryAllowedByInf)` — when the site
    // parameter disallows infection-side entry the surgery lock is not taken at all
    it('should skip the surgery lock when the fields will be read-only', () => {
      service.getSurgery(11, 55, true).subscribe();
      expect(apiServiceMock.getInfectionSurgery).toHaveBeenCalledOnceWith(11, 55, true);
    });

    // The editable path must take the lock, otherwise two users can edit the same surgery
    it('should take the surgery lock when the fields will be editable', () => {
      service.getSurgery(11, 55, false).subscribe();
      expect(apiServiceMock.getInfectionSurgery).toHaveBeenCalledOnceWith(11, 55, false);
    });

    // The surgery carries its own LockID/LockMessage, which the caller prepends to the generic
    // failure sentence (CF-024) — both must reach the caller intact
    it('should emit the surgery record including its own lock fields', () => {
      const surgery = { OID: 55, LockID: 9, LockMessage: 'Locked by SMITH' } as Surgery;
      apiServiceMock.getInfectionSurgery.and.returnValue(of(surgery));

      let emitted: Surgery | undefined;
      service.getSurgery(11, 55, false).subscribe((r) => (emitted = r));

      expect(emitted).toBe(surgery);
    });
  });

  describe('buildProcedureLookup()', () => {
    // Verifies the encounter and the *linked surgery* OID are forwarded in that order — swapping
    // them would build the lookup set against the wrong record
    it('should call the API with the encounter and surgery OIDs', () => {
      service.buildProcedureLookup(11, 55).subscribe();
      expect(apiServiceMock.buildInfectionProcedureLookup).toHaveBeenCalledOnceWith(11, 55);
    });

    // Verifies the build result passes through so the caller can gate the procedure picker
    it('should emit the build result returned by the API', () => {
      apiServiceMock.buildInfectionProcedureLookup.and.returnValue(of(false));

      let emitted: boolean | undefined;
      service.buildProcedureLookup(11, 55).subscribe((r) => (emitted = r));

      expect(emitted).toBeFalse();
    });
  });

  describe('getNnis()', () => {
    // Six positional arguments with no object wrapper — any re-ordering silently scores the wrong
    // procedure, so the full argument list is asserted
    it('should forward every scoring input in order', () => {
      service.getNnis('01:30', 101, 2, 3, 4, true).subscribe();
      expect(apiServiceMock.getInfectionNnis).toHaveBeenCalledOnceWith('01:30', 101, 2, 3, 4, true);
    });

    // The ICD-9 flag selects the procedure code set used for scoring
    it('should forward a false ICD9 flag', () => {
      service.getNnis('01:30', 101, 2, 3, 4, false).subscribe();
      expect(apiServiceMock.getInfectionNnis).toHaveBeenCalledOnceWith('01:30', 101, 2, 3, 4, false);
    });

    // Verifies the computed risk score passes through
    it('should emit the risk score returned by the API', () => {
      apiServiceMock.getInfectionNnis.and.returnValue(of('3'));

      let emitted: string | undefined;
      service.getNnis('01:30', 101, 2, 3, 4, true).subscribe((r) => (emitted = r));

      expect(emitted).toBe('3');
    });

    // An empty score means the inputs were incomplete; that blank must be written back onto the row
    // control rather than ignored (CF-018), so the wrapper must not swallow or substitute it
    it('should emit an empty score when the scoring inputs are incomplete', () => {
      apiServiceMock.getInfectionNnis.and.returnValue(of(''));

      let emitted: string | undefined;
      service.getNnis('', 0, 0, 0, 0, true).subscribe((r) => (emitted = r));

      expect(emitted).toBe('');
    });
  });

  describe('setFocusDate()', () => {
    // Verifies the extended ID and date land on the Focus timeline call in order
    it('should call the API with the extended ID and date value', () => {
      service.setFocusDate('IC22', '2026-01-15').subscribe();
      expect(apiServiceMock.setInfectionFocusDate).toHaveBeenCalledOnceWith('IC22', '2026-01-15');
    });

    // Verifies the result passes through
    it('should emit the result returned by the API', () => {
      apiServiceMock.setInfectionFocusDate.and.returnValue(of(true));

      let emitted: boolean | undefined;
      service.setFocusDate('IC22', '2026-01-15').subscribe((r) => (emitted = r));

      expect(emitted).toBeTrue();
    });
  });

  describe('removeLock()', () => {
    // The form holds two locks (the episode LockID and, when a surgery is linked, SurgeryLockID) and
    // both are released on every exit path
    it('should release a real lock through the locking service', () => {
      service.removeLock(9);
      expect(lockingServiceMock.removeLock).toHaveBeenCalledOnceWith(9);
    });

    // A 0 lock ID is the normal state for an unlinked surgery or an inquiry-mode open — calling
    // through would ask the server to release a lock that was never taken
    it('should ignore a zero lock ID', () => {
      service.removeLock(0);
      expect(lockingServiceMock.removeLock).not.toHaveBeenCalled();
    });

    // Guards the same falsy short-circuit for an unset lock reaching the method as undefined
    it('should ignore an undefined lock ID', () => {
      service.removeLock(undefined as never as number);
      expect(lockingServiceMock.removeLock).not.toHaveBeenCalled();
    });

    // removeLock is fire-and-forget (void) — callers on the exit path have nothing to subscribe to
    it('should return nothing', () => {
      expect(service.removeLock(9)).toBeUndefined();
    });
  });

  // ERROR HANDLING
  describe('ERROR HANDLING', () => {
    // Verifies API errors are not swallowed by the wrapper — the caller still sees them
    it('should propagate an API error to the subscriber', () => {
      const failure = new Error('API down');
      apiServiceMock.getInfectionComments.and.returnValue(throwError(() => failure));

      let caught: unknown;
      service.getInfectionComments(321).subscribe({ error: (e) => (caught = e) });

      expect(caught).toBe(failure);
    });

    // The save path is the one where a swallowed error would lose the user's work silently
    it('should propagate a save error to the subscriber', () => {
      const failure = new Error('Save rejected');
      apiServiceMock.setInfectionControl.and.returnValue(throwError(() => failure));

      let caught: unknown;
      service
        .saveInfectionControl({} as InfectionControl, {} as UserFormForm)
        .subscribe({ error: (e) => (caught = e) });

      expect(caught).toBe(failure);
    });

    // A lock failure on the surgery link must surface so the caller can prepend LockMessage (CF-024)
    it('should propagate a surgery lookup error to the subscriber', () => {
      const failure = new Error('Surgery locked');
      apiServiceMock.getInfectionSurgery.and.returnValue(throwError(() => failure));

      let caught: unknown;
      service.getSurgery(11, 55, false).subscribe({ error: (e) => (caught = e) });

      expect(caught).toBe(failure);
    });
  });
});
