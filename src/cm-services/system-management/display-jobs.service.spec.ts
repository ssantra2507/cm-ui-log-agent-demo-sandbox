import { TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import { SystemManagerService as SystemManagerApiService } from 'projects/cm-midas-api';
import { DisplayJobsService } from './display-jobs.service';

/**
 * Data access for System Management -> Display Jobs (legacy `SystemManager/JobStatus.vb`, code `DJB`).
 *
 * The service delegates to the generated `SystemManagerService` client, so these specs mock that client
 * rather than driving HTTP — URL and param serialization belong to the generated code.
 *
 * What IS this service's contract, and what these specs pin:
 *   1. **Field defaulting.** The WebAPI serialises with `NullValueHandling.Ignore`, so a null string is
 *      ABSENT from the JSON and arrives as `undefined`, not `''`. Every mapped field must default.
 *   2. **The deliberate error-handling asymmetry.** The two grid reads have NO `catchError` — "no rows"
 *      and "the read failed" must stay distinguishable by the caller. `getLockOutStatus` DOES catch
 *      (the chip must render something). `toggleLockOut` does NOT (a swallowed failure would relabel the
 *      chip to a state the server is not in, and recovery can need a system restart). The two writes
 *      catch and map to `{ OK: false }` so callers branch on `OK`, never on an empty message (CF-008).
 */
describe('DisplayJobsService', () => {
  let service: DisplayJobsService;
  let api: jasmine.SpyObj<SystemManagerApiService>;

  /** Casts a stubbed emission to the generated client's overloaded return type. */
  const emit = (body: unknown) => of(body) as Observable<never>;
  const fail = (body?: unknown) => throwError(() => body ?? new Error('boom')) as Observable<never>;

  beforeEach(() => {
    api = jasmine.createSpyObj<SystemManagerApiService>('SystemManagerApiService', [
      'getDisplayJobsUsers',
      'getDisplayJobsJobs',
      'getDisplayJobsLicense',
      'getDisplayJobsLockOutStatus',
      'toggleDisplayJobsLockOut',
      'terminateDisplayJobsSession',
      'sendDisplayJobsMessage',
    ]);

    TestBed.configureTestingModule({
      providers: [DisplayJobsService, { provide: SystemManagerApiService, useValue: api }],
    });

    service = TestBed.inject(DisplayJobsService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  // ---------------------------------------------------------------------------------------------
  // getUsers()
  // ---------------------------------------------------------------------------------------------

  describe('getUsers()', () => {
    // Verifies the endpoint is called with no arguments — the namespace comes from the session.
    it('should call the users endpoint', () => {
      api.getDisplayJobsUsers.and.returnValue(emit({}));

      service.getUsers().subscribe();

      expect(api.getDisplayJobsUsers).toHaveBeenCalledTimes(1);
    });

    // Verifies a fully-populated response is mapped field for field.
    it('should map a populated response', () => {
      api.getDisplayJobsUsers.and.returnValue(
        emit({
          NamespaceCode: 'MIDAS',
          NamespaceDisplay: 'MIDAS (live)',
          Servers: ['SRV01', 'SRV02'],
          Users: [
            {
              IPAddress: '10.0.0.1',
              IdleTime: 12,
              IdleTimeDisplay: '12 min',
              LoginTime: '08:15',
              Namespace: 'MIDAS',
              PID: '1344',
              Server: 'SRV01',
              SessionID: 7,
              UserCode: 'NAWSEC',
              UserName: 'Security, Nate',
              UserOID: 42,
              Workstation: 'WS01',
            },
          ],
        })
      );

      let result: any;
      service.getUsers().subscribe((value) => (result = value));

      expect(result.NamespaceCode).toBe('MIDAS');
      expect(result.NamespaceDisplay).toBe('MIDAS (live)');
      expect(result.Servers).toEqual(['SRV01', 'SRV02']);
      expect(result.Users.length).toBe(1);
      expect(result.Users[0]).toEqual({
        IPAddress: '10.0.0.1',
        IdleTime: 12,
        IdleTimeDisplay: '12 min',
        LoginTime: '08:15',
        Namespace: 'MIDAS',
        PID: '1344',
        Server: 'SRV01',
        SessionID: 7,
        UserCode: 'NAWSEC',
        UserName: 'Security, Nate',
        UserOID: 42,
        Workstation: 'WS01',
      });
    });

    // Verifies EVERY user field defaults when absent. This is the `NullValueHandling.Ignore` contract:
    // an omitted string arrives as undefined, and an undefined leaking into the grid renders "undefined".
    it('should default every absent user field', () => {
      api.getDisplayJobsUsers.and.returnValue(emit({ Users: [{}] }));

      let result: any;
      service.getUsers().subscribe((value) => (result = value));

      expect(result.Users[0]).toEqual({
        IPAddress: '',
        IdleTime: 0,
        IdleTimeDisplay: '',
        LoginTime: '',
        Namespace: '',
        PID: '',
        Server: '',
        SessionID: 0,
        UserCode: '',
        UserName: '',
        UserOID: 0,
        Workstation: '',
      });
    });

    // Verifies the envelope defaults when the whole response is empty.
    it('should default the envelope for an empty response', () => {
      api.getDisplayJobsUsers.and.returnValue(emit({}));

      let result: any;
      service.getUsers().subscribe((value) => (result = value));

      expect(result).toEqual({ NamespaceCode: '', NamespaceDisplay: '', Servers: [], Users: [] });
    });

    // Verifies the `response?.` guard tolerates a null body (a 204, say) rather than throwing.
    it('should tolerate a null response', () => {
      api.getDisplayJobsUsers.and.returnValue(emit(null));

      let result: any;
      service.getUsers().subscribe((value) => (result = value));

      expect(result).toEqual({ NamespaceCode: '', NamespaceDisplay: '', Servers: [], Users: [] });
    });

    // Verifies a null entry inside Servers is coerced to '' rather than leaking null into the picker.
    it('should coerce a null server entry to an empty string', () => {
      api.getDisplayJobsUsers.and.returnValue(emit({ Servers: ['SRV01', null] }));

      let result: any;
      service.getUsers().subscribe((value) => (result = value));

      expect(result.Servers).toEqual(['SRV01', '']);
    });

    // Verifies the read does NOT swallow a failure. This is the deliberate choice: an empty grid and "the
    // session list could not be read" are different facts, and only the caller can say which happened.
    it('should propagate an error rather than degrade to an empty list', () => {
      api.getDisplayJobsUsers.and.returnValue(fail());

      let errored = false;
      let emitted = false;
      service.getUsers().subscribe({ next: () => (emitted = true), error: () => (errored = true) });

      expect(errored).toBeTrue();
      expect(emitted).toBeFalse();
    });
  });

  // ---------------------------------------------------------------------------------------------
  // getJobs()
  // ---------------------------------------------------------------------------------------------

  describe('getJobs()', () => {
    it('should call the jobs endpoint', () => {
      api.getDisplayJobsJobs.and.returnValue(emit({ Jobs: [] }));

      service.getJobs().subscribe();

      expect(api.getDisplayJobsJobs).toHaveBeenCalledTimes(1);
    });

    // Verifies a populated job is mapped field for field, including the raw State code.
    it('should map a populated job', () => {
      api.getDisplayJobsJobs.and.returnValue(
        emit({
          Jobs: [
            {
              CacheUserName: 'cacheusr',
              IPAddress: '10.0.0.2',
              MemoryUsed: '734k',
              Namespace: '%SYS',
              OpenDevices: '|TCP|30030|1344',
              PID: 1344,
              Routine: 'ROUTINE',
              State: 'HANGW',
            },
          ],
        })
      );

      let result: any;
      service.getJobs().subscribe((value) => (result = value));

      expect(result.length).toBe(1);
      expect(result[0]).toEqual({
        CacheUserName: 'cacheusr',
        IPAddress: '10.0.0.2',
        MemoryUsed: '734k',
        Namespace: '%SYS',
        OpenDevices: '|TCP|30030|1344',
        PID: 1344,
        Routine: 'ROUTINE',
        State: 'HANGW',
      });
    });

    // Verifies every absent job field defaults.
    it('should default every absent job field', () => {
      api.getDisplayJobsJobs.and.returnValue(emit({ Jobs: [{}] }));

      let result: any;
      service.getJobs().subscribe((value) => (result = value));

      expect(result[0]).toEqual({
        CacheUserName: '',
        IPAddress: '',
        MemoryUsed: '',
        Namespace: '',
        OpenDevices: '',
        PID: 0,
        Routine: '',
        State: '',
      });
    });

    // Verifies an absent Jobs key yields an empty list.
    it('should return an empty list when Jobs is absent', () => {
      api.getDisplayJobsJobs.and.returnValue(emit({}));

      let result: any;
      service.getJobs().subscribe((value) => (result = value));

      expect(result).toEqual([]);
    });

    // Verifies %SYS jobs are NOT filtered out — legacy shows them, so the target must too.
    it('should include %SYS jobs', () => {
      api.getDisplayJobsJobs.and.returnValue(emit({ Jobs: [{ Namespace: '%SYS' }, { Namespace: 'MIDAS' }] }));

      let result: any;
      service.getJobs().subscribe((value) => (result = value));

      expect(result.length).toBe(2);
      expect(result.map((job: { Namespace: string }) => job.Namespace)).toEqual(['%SYS', 'MIDAS']);
    });

    // Verifies duplicate PIDs are all carried through — the server legitimately returns them, and it was
    // keying rows by PID (not this mapping) that collapsed rows in an earlier build.
    it('should carry through jobs sharing a PID', () => {
      api.getDisplayJobsJobs.and.returnValue(
        emit({ Jobs: [{ PID: 1344, Routine: 'A' }, { PID: 1344, Routine: 'B' }] })
      );

      let result: any;
      service.getJobs().subscribe((value) => (result = value));

      expect(result.length).toBe(2);
    });

    // Verifies the read propagates a failure, same reasoning as getUsers().
    it('should propagate an error rather than degrade to an empty list', () => {
      api.getDisplayJobsJobs.and.returnValue(fail());

      let errored = false;
      service.getJobs().subscribe({ next: () => undefined, error: () => (errored = true) });

      expect(errored).toBeTrue();
    });
  });

  // ---------------------------------------------------------------------------------------------
  // getLicense()
  // ---------------------------------------------------------------------------------------------

  describe('getLicense()', () => {
    // Verifies the blob is returned verbatim — CRLFs intact, nothing parsed or reordered. The
    // Description/Value split is presentation and belongs to the modal.
    it('should return the blob unchanged, CRLFs intact', () => {
      const blob = 'Local view of license use.\r\n250   Licensed users';
      api.getDisplayJobsLicense.and.returnValue(emit(blob));

      let result: string;
      service.getLicense().subscribe((value) => (result = value));

      expect(result).toBe(blob);
    });

    // Verifies a null body becomes an empty string rather than reaching the modal as null.
    it('should default a null blob to an empty string', () => {
      api.getDisplayJobsLicense.and.returnValue(emit(null));

      let result: string;
      service.getLicense().subscribe((value) => (result = value));

      expect(result).toBe('');
    });

    it('should call the license endpoint', () => {
      api.getDisplayJobsLicense.and.returnValue(emit(''));

      service.getLicense().subscribe();

      expect(api.getDisplayJobsLicense).toHaveBeenCalledTimes(1);
    });
  });

  // ---------------------------------------------------------------------------------------------
  // getLockOutStatus() — the one read that DOES catch
  // ---------------------------------------------------------------------------------------------

  describe('getLockOutStatus()', () => {
    // Verifies a populated status is mapped.
    it('should map a populated status', () => {
      api.getDisplayJobsLockOutStatus.and.returnValue(
        emit({
          IsLockedOut: true,
          LockedOutAreas: 'MIDAS, TEST',
          NamespaceCode: 'MIDAS',
          NamespaceDisplay: 'MIDAS (live)',
        })
      );

      let result: any;
      service.getLockOutStatus().subscribe((value) => (result = value));

      expect(result).toEqual({
        IsLockedOut: true,
        LockedOutAreas: 'MIDAS, TEST',
        NamespaceCode: 'MIDAS',
        NamespaceDisplay: 'MIDAS (live)',
      });
    });

    // Verifies `IsLockedOut` is strict-compared, so a truthy non-boolean (a `1`, a `'true'`) does not
    // silently read as locked.
    it('should coerce IsLockedOut strictly to a boolean', () => {
      api.getDisplayJobsLockOutStatus.and.returnValue(emit({ IsLockedOut: 1 }));

      let result: any;
      service.getLockOutStatus().subscribe((value) => (result = value));

      expect(result.IsLockedOut).toBeFalse();
    });

    // Verifies the defaults for an empty response.
    it('should default every field for an empty response', () => {
      api.getDisplayJobsLockOutStatus.and.returnValue(emit({}));

      let result: any;
      service.getLockOutStatus().subscribe((value) => (result = value));

      expect(result).toEqual({ IsLockedOut: false, LockedOutAreas: '', NamespaceCode: '', NamespaceDisplay: '' });
    });

    // Verifies THIS read degrades instead of propagating — unlike the two grid reads. The chip has to
    // render something, and "open" is the state the screen starts in anyway.
    it('should degrade to an unlocked status on error rather than propagating', () => {
      api.getDisplayJobsLockOutStatus.and.returnValue(fail());

      let result: any;
      let errored = false;
      service.getLockOutStatus().subscribe({ next: (value) => (result = value), error: () => (errored = true) });

      expect(errored).toBeFalse();
      expect(result).toEqual({ IsLockedOut: false, LockedOutAreas: '', NamespaceCode: '', NamespaceDisplay: '' });
    });
  });

  // ---------------------------------------------------------------------------------------------
  // toggleLockOut() — the write that must NOT catch
  // ---------------------------------------------------------------------------------------------

  describe('toggleLockOut()', () => {
    // Verifies the new state is passed straight through, so the chip and toggle relabel without a second GET.
    it('should pass the new locked state through', () => {
      api.toggleDisplayJobsLockOut.and.returnValue(emit(true));

      let result: boolean;
      service.toggleLockOut().subscribe((value) => (result = value));

      expect(result).toBeTrue();
    });

    it('should pass an unlocked state through', () => {
      api.toggleDisplayJobsLockOut.and.returnValue(emit(false));

      let result: boolean;
      service.toggleLockOut().subscribe((value) => (result = value));

      expect(result).toBeFalse();
    });

    // Verifies the failure PROPAGATES. A swallowed failure here would relabel the chip to a state the
    // server is not in, and recovering a wrongly-locked namespace can need a system restart.
    it('should propagate an error rather than swallow it', () => {
      api.toggleDisplayJobsLockOut.and.returnValue(fail());

      let errored = false;
      service.toggleLockOut().subscribe({ next: () => undefined, error: () => (errored = true) });

      expect(errored).toBeTrue();
    });
  });

  // ---------------------------------------------------------------------------------------------
  // terminateSession()
  // ---------------------------------------------------------------------------------------------

  describe('terminateSession()', () => {
    // Verifies the session id is sent in the documented body shape.
    it('should post the session id', () => {
      api.terminateDisplayJobsSession.and.returnValue(emit({ OK: true }));

      service.terminateSession(77).subscribe();

      expect(api.terminateDisplayJobsSession).toHaveBeenCalledOnceWith({ SessionId: 77 });
    });

    // Verifies a success result is mapped.
    it('should map a successful result', () => {
      api.terminateDisplayJobsSession.and.returnValue(emit({ OK: true, ErrorMessage: '' }));

      let result: any;
      service.terminateSession(77).subscribe((value) => (result = value));

      expect(result).toEqual({ OK: true, ErrorMessage: '' });
    });

    // Verifies `OK` is strict-compared, so a missing flag is a failure rather than truthy-by-accident.
    it('should treat an absent OK flag as a failure', () => {
      api.terminateDisplayJobsSession.and.returnValue(emit({ ErrorMessage: 'nope' }));

      let result: any;
      service.terminateSession(77).subscribe((value) => (result = value));

      expect(result).toEqual({ OK: false, ErrorMessage: 'nope' });
    });

    // Verifies a 400/500 body is mapped into `{ OK: false, ErrorMessage }` — the CF-008 shape, so callers
    // branch on OK and never on whether a message string is empty.
    it('should map an error body into an OK-false result', () => {
      api.terminateDisplayJobsSession.and.returnValue(fail({ error: { OK: false, ErrorMessage: 'Session gone.' } }));

      let result: any;
      let errored = false;
      service.terminateSession(77).subscribe({ next: (value) => (result = value), error: () => (errored = true) });

      expect(errored).toBeFalse();
      expect(result).toEqual({ OK: false, ErrorMessage: 'Session gone.' });
    });

    // Verifies the fallback message when the error carries no body.
    it('should use the fallback message when the error has no body', () => {
      api.terminateDisplayJobsSession.and.returnValue(fail({}));

      let result: any;
      service.terminateSession(77).subscribe((value) => (result = value));

      expect(result).toEqual({ OK: false, ErrorMessage: 'The session could not be terminated.' });
    });
  });

  // ---------------------------------------------------------------------------------------------
  // sendMessage()
  // ---------------------------------------------------------------------------------------------

  describe('sendMessage()', () => {
    // Verifies the request is passed through in the documented shape.
    it('should post the request body', () => {
      api.sendDisplayJobsMessage.and.returnValue(emit({ OK: true }));

      service.sendMessage({ AllUsers: false, Message: 'hi', Server: 'SRV01', SessionId: 77 }).subscribe();

      expect(api.sendDisplayJobsMessage).toHaveBeenCalledOnceWith({
        AllUsers: false,
        Message: 'hi',
        Server: 'SRV01',
        SessionId: 77,
      });
    });

    // Verifies `AllUsers` is strict-compared. A truthy non-boolean must NOT become a broadcast — this is
    // the one field where a coercion mistake sends a private note site-wide.
    it('should coerce a truthy non-boolean AllUsers to false', () => {
      api.sendDisplayJobsMessage.and.returnValue(emit({ OK: true }));

      service.sendMessage({ AllUsers: 1 as unknown as boolean, Message: 'hi', SessionId: 77 }).subscribe();

      expect(api.sendDisplayJobsMessage).toHaveBeenCalledOnceWith({
        AllUsers: false,
        Message: 'hi',
        Server: '',
        SessionId: 77,
      });
    });

    // Verifies an explicit true broadcast is preserved.
    it('should preserve an explicit broadcast flag', () => {
      api.sendDisplayJobsMessage.and.returnValue(emit({ OK: true }));

      service.sendMessage({ AllUsers: true, Message: 'all', SessionId: 0 }).subscribe();

      expect(api.sendDisplayJobsMessage).toHaveBeenCalledOnceWith({
        AllUsers: true,
        Message: 'all',
        Server: '',
        SessionId: 0,
      });
    });

    // Verifies the optional fields default, including Server (unused by the current modal, D-18).
    it('should default the optional request fields', () => {
      api.sendDisplayJobsMessage.and.returnValue(emit({ OK: true }));

      service.sendMessage({} as never).subscribe();

      expect(api.sendDisplayJobsMessage).toHaveBeenCalledOnceWith({
        AllUsers: false,
        Message: '',
        Server: '',
        SessionId: 0,
      });
    });

    // Verifies a null request does not throw — the `request?.` guards cover it.
    it('should tolerate a null request', () => {
      api.sendDisplayJobsMessage.and.returnValue(emit({ OK: true }));

      service.sendMessage(null as never).subscribe();

      expect(api.sendDisplayJobsMessage).toHaveBeenCalledOnceWith({
        AllUsers: false,
        Message: '',
        Server: '',
        SessionId: 0,
      });
    });

    // Verifies a success result is mapped.
    it('should map a successful result', () => {
      api.sendDisplayJobsMessage.and.returnValue(emit({ OK: true, ErrorMessage: '' }));

      let result: any;
      service.sendMessage({ AllUsers: true, Message: 'hi', SessionId: 0 }).subscribe((value) => (result = value));

      expect(result).toEqual({ OK: true, ErrorMessage: '' });
    });

    // Verifies an error body is mapped into the CF-008 shape.
    it('should map an error body into an OK-false result', () => {
      api.sendDisplayJobsMessage.and.returnValue(fail({ error: { OK: false, ErrorMessage: 'Too long.' } }));

      let result: any;
      let errored = false;
      service
        .sendMessage({ AllUsers: false, Message: 'hi', SessionId: 77 })
        .subscribe({ next: (value) => (result = value), error: () => (errored = true) });

      expect(errored).toBeFalse();
      expect(result).toEqual({ OK: false, ErrorMessage: 'Too long.' });
    });

    // Verifies the fallback message when the error carries no body.
    it('should use the fallback message when the error has no body', () => {
      api.sendDisplayJobsMessage.and.returnValue(fail({}));

      let result: any;
      service.sendMessage({ AllUsers: true, Message: 'hi', SessionId: 0 }).subscribe((value) => (result = value));

      expect(result).toEqual({ OK: false, ErrorMessage: 'The message could not be sent.' });
    });
  });
});
