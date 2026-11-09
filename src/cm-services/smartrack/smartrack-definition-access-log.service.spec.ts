import { EventEmitter } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';

import { AccessLog, FunctionDefn, MidasFunctions } from 'projects/cm-midas-api';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { AuthenticationService, CoreService, OpenitemsService } from 'src/cm-services/public-api';
import { SmarTrackDefinitionAccessLogService } from './smartrack-definition-access-log.service';

describe('SmarTrackDefinitionAccessLogService', () => {
  let service: SmarTrackDefinitionAccessLogService;
  let accessLogService: { addAuditLog: jasmine.Spy };
  let coreService: { getFunctionDefn: jasmine.Spy };
  let authenticationService: { isUserLoggedIn: jasmine.Spy; loggedIn: boolean };
  let pillCloseEvent: EventEmitter<{ id: number; closeDirtyForm: boolean }>;
  let dirtyPills: Set<number>;
  let nextId: number;

  const posted = (): AccessLog[] => accessLogService.addAuditLog.calls.allArgs().map((args) => args[0] as AccessLog);

  beforeEach(() => {
    nextId = 100;
    dirtyPills = new Set<number>();
    pillCloseEvent = new EventEmitter();
    accessLogService = {
      addAuditLog: jasmine.createSpy('addAuditLog').and.callFake((log: AccessLog) => of(log.EntryLog ? ++nextId : 0)),
    };
    coreService = {
      getFunctionDefn: jasmine
        .createSpy('getFunctionDefn')
        .and.returnValue(of({ LogAccessEntryGenerically: true, LogAccessExitGenerically: true } as FunctionDefn)),
    };
    authenticationService = { isUserLoggedIn: jasmine.createSpy('isUserLoggedIn').and.returnValue(true), loggedIn: true };

    TestBed.configureTestingModule({
      providers: [
        { provide: AccessLogService, useValue: accessLogService },
        { provide: CoreService, useValue: coreService },
        { provide: AuthenticationService, useValue: authenticationService },
        {
          provide: OpenitemsService,
          useValue: { pillCloseEvent, getItemProp: (id: number) => dirtyPills.has(id) },
        },
      ],
    });
    service = TestBed.inject(SmarTrackDefinitionAccessLogService);
  });

  it('should post a blank-action, non-patient entry row on open', () => {
    const session = service.open(MidasFunctions.STDF);

    expect(coreService.getFunctionDefn).toHaveBeenCalledWith(MidasFunctions.STDF);
    expect(session.id).toBe(101);
    const [entry] = posted();
    expect(entry.Action).toBeNull();
    expect(entry.EntryLog).toBeTrue();
    expect(entry.DataSaved).toBeFalse();
    expect(entry.OID).toBe(0);
    expect(entry.PatientOID).toBe(0);
    expect(entry.EncounterOID).toBe(0);
    expect(entry.FunctionCode).toBe(MidasFunctions.STDF);
  });

  it('should not log when the function does not log access generically', () => {
    coreService.getFunctionDefn.and.returnValue(of({ LogAccessEntryGenerically: false } as FunctionDefn));
    const session = service.open(MidasFunctions.STDF);
    service.close(session, true);
    expect(accessLogService.addAuditLog).not.toHaveBeenCalled();
  });

  it('should close the entry row with an exit row carrying Data Saved', () => {
    const saved = service.open(MidasFunctions.STDF);
    const cancelled = service.open(MidasFunctions.STDF);
    service.close(saved, true);
    service.close(cancelled, false);

    const exits = posted().filter((log) => !log.EntryLog);
    expect(exits.map((log) => [log.OID, log.DataSaved, log.Action])).toEqual([
      [101, true, null],
      [102, false, null],
    ]);
  });

  it('should post one exit row however often it is closed', () => {
    const session = service.open(MidasFunctions.STDF);
    service.close(session, true);
    service.close(session, false);
    expect(posted().filter((log) => !log.EntryLog).length).toBe(1);
  });

  it('should post the exit row once a still-pending entry row comes back', () => {
    const entry$ = new Subject<number>();
    accessLogService.addAuditLog.and.callFake((log: AccessLog) => (log.EntryLog ? entry$ : of(0)));
    const session = service.open(MidasFunctions.STDF);
    service.close(session, false);
    expect(posted().length).toBe(1);

    entry$.next(55);
    const exit = posted()[1];
    expect(exit.EntryLog).toBeFalse();
    expect(exit.OID).toBe(55);
    expect(exit.DataSaved).toBeFalse();
  });

  it('should post nothing once the user is logged out', () => {
    const session = service.open(MidasFunctions.STDF);
    authenticationService.isUserLoggedIn.and.returnValue(false);
    authenticationService.loggedIn = false;
    service.close(session, false);
    service.open(MidasFunctions.STDF);
    expect(posted().length).toBe(1);
  });

  it('should hand a session over exactly once', () => {
    const session = service.open(MidasFunctions.STDF);
    service.handOff(MidasFunctions.STDF, session);
    expect(service.takeHandOff(MidasFunctions.STDF)).toBe(session);
    expect(service.takeHandOff(MidasFunctions.STDF)).toBeNull();
  });

  it('should hand a session over only to the same function code', () => {
    const indicator = service.open(MidasFunctions.STDF);
    const worklist = service.open(MidasFunctions.STDW);
    service.handOff(MidasFunctions.STDF, indicator);
    service.handOff(MidasFunctions.STDW, worklist);
    expect(service.takeHandOff(MidasFunctions.STDW)).toBe(worklist);
    expect(service.takeHandOff(MidasFunctions.STDW)).toBeNull();
    expect(service.takeHandOff(MidasFunctions.STDF)).toBe(indicator);
  });

  it('should clear an earlier hand-off of the same function code when handed null', () => {
    const indicator = service.open(MidasFunctions.STDF);
    const worklist = service.open(MidasFunctions.STDW);
    service.handOff(MidasFunctions.STDF, indicator);
    service.handOff(MidasFunctions.STDW, worklist);
    service.handOff(MidasFunctions.STDF, null);
    expect(service.takeHandOff(MidasFunctions.STDF)).toBeNull();
    expect(service.takeHandOff(MidasFunctions.STDW)).toBe(worklist);
  });

  it('should not hand over a session that was closed in the meantime', () => {
    const session = service.open(MidasFunctions.STDF);
    service.handOff(MidasFunctions.STDF, session);
    service.close(session, false);
    expect(service.takeHandOff(MidasFunctions.STDF)).toBeNull();
  });

  describe('restore', () => {
    it('should return the pill session still open in memory, ahead of the stored id', () => {
      const session = service.open(MidasFunctions.STDF);
      service.attach(7, session);
      service.detach(7);
      expect(service.restore(7, MidasFunctions.STDF, 999)).toBe(session);
    });

    it('should resume from the stored id after a reload', () => {
      const session = service.restore(7, MidasFunctions.STDF, 42);
      service.close(session, true);
      const exit = posted()[0];
      expect(exit.OID).toBe(42);
      expect(exit.DataSaved).toBeTrue();
    });

    it('should return nothing without a live session or a stored id', () => {
      expect(service.restore(7, MidasFunctions.STDF, 0)).toBeNull();
    });
  });

  describe('pill close', () => {
    it('should close the session of a pill closed while its page is not showing', () => {
      service.attach(7, service.open(MidasFunctions.STDF));
      service.detach(7);
      pillCloseEvent.emit({ id: 7, closeDirtyForm: false });
      const exit = posted()[1];
      expect(exit.EntryLog).toBeFalse();
      expect(exit.OID).toBe(101);
      expect(exit.DataSaved).toBeFalse();
    });

    it('should leave a showing page to close its own session', () => {
      service.attach(7, service.open(MidasFunctions.STDF));
      pillCloseEvent.emit({ id: 7, closeDirtyForm: false });
      expect(posted().length).toBe(1);
    });

    it('should keep the session of a dirty background pill, which the footer only switches to', () => {
      service.attach(7, service.open(MidasFunctions.STDF));
      service.detach(7);
      dirtyPills.add(7);
      pillCloseEvent.emit({ id: 7, closeDirtyForm: false });
      expect(posted().length).toBe(1);
    });

    it('should forget a handed-off session, so closing the old pill does not close it', () => {
      const session = service.open(MidasFunctions.STDF);
      service.attach(7, session);
      service.handOff(MidasFunctions.STDF, session);
      service.detach(7);
      pillCloseEvent.emit({ id: 7, closeDirtyForm: true });
      expect(posted().length).toBe(1);
      expect(service.takeHandOff(MidasFunctions.STDF)).toBe(session);
    });
  });

  it('should produce the legacy rows for create, save, reopen and cancel', () => {
    const first = service.open(MidasFunctions.STDF);
    service.handOff(MidasFunctions.STDF, first);
    service.close(service.takeHandOff(MidasFunctions.STDF), true);
    const second = service.open(MidasFunctions.STDF);
    service.handOff(MidasFunctions.STDF, second);
    service.close(service.takeHandOff(MidasFunctions.STDF), false);
    service.open(MidasFunctions.STDF);

    expect(posted().map((log) => [log.EntryLog, log.OID, log.DataSaved])).toEqual([
      [true, 0, false],
      [false, 101, true],
      [true, 0, false],
      [false, 102, false],
      [true, 0, false],
    ]);
    expect(posted().every((log) => log.Action === null)).toBeTrue();
  });
});
