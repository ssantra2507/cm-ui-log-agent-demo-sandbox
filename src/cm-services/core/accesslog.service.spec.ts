import { NgZone } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AccessLog, AccessLogAction, CoreService } from 'projects/cm-midas-api';
import { of, throwError } from 'rxjs';
import { GetDefaultAccessLog } from 'src/cm-model/public-api';
import { AccessLogService } from './accesslog.service';

describe('AccessLogService', () => {
  let service: AccessLogService;
  let apiCoreServiceMock: jasmine.SpyObj<CoreService>;
  let ngZoneMock: { runOutsideAngular: jasmine.Spy };

  beforeEach(() => {
    apiCoreServiceMock = jasmine.createSpyObj('CoreService', ['addAccessLog', 'addExitAccessLog']);
    ngZoneMock = {
      runOutsideAngular: jasmine.createSpy('runOutsideAngular').and.callFake((fn: () => unknown) => fn()),
    };

    TestBed.configureTestingModule({
      providers: [
        AccessLogService,
        { provide: CoreService, useValue: apiCoreServiceMock },
        { provide: NgZone, useValue: ngZoneMock },
      ],
    });

    service = TestBed.inject(AccessLogService);
  });

  // ─── INITIAL STATE ──────────────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });
  });

  // ─── addAuditLog ─────────────────────────────────────────────────────────────

  describe('addAuditLog', () => {
    beforeEach(() => {
      apiCoreServiceMock.addAccessLog.and.returnValue(of(null) as any);
    });

    it('should call zone.runOutsideAngular', () => {
      service.addAuditLog(GetDefaultAccessLog());
      expect(ngZoneMock.runOutsideAngular).toHaveBeenCalled();
    });

    it('should call apiCoreService.addAccessLog with the provided AccessLog', () => {
      const accessLog = GetDefaultAccessLog();
      service.addAuditLog(accessLog);
      expect(apiCoreServiceMock.addAccessLog).toHaveBeenCalledWith(accessLog);
    });

    it('should emit what apiCoreService.addAccessLog emits (the id passes through the close-on-write tap)', () => {
      apiCoreServiceMock.addAccessLog.and.returnValue(of(41) as any);
      let emitted: unknown;
      service.addAuditLog(GetDefaultAccessLog()).subscribe((v) => (emitted = v));
      expect(emitted).toBe(41);
    });
  });

  // ─── addNoActionAuditLog ─────────────────────────────────────────────────────

  describe('addNoActionAuditLog', () => {
    beforeEach(() => {
      apiCoreServiceMock.addExitAccessLog.and.returnValue(of(null) as any);
    });

    it('should call zone.runOutsideAngular', () => {
      service.addNoActionAuditLog(GetDefaultAccessLog());
      expect(ngZoneMock.runOutsideAngular).toHaveBeenCalled();
    });

    it('should post through addExitAccessLog — the blank-Action door — and not addAccessLog', () => {
      const accessLog = GetDefaultAccessLog();
      service.addNoActionAuditLog(accessLog);
      expect(apiCoreServiceMock.addExitAccessLog).toHaveBeenCalledWith(accessLog);
      expect(apiCoreServiceMock.addAccessLog).not.toHaveBeenCalled();
    });

    it('should pass the payload through untouched — EntryLog is the caller’s, not the endpoint’s', () => {
      const accessLog = GetDefaultAccessLog();
      accessLog.EntryLog = true;
      accessLog.Action = null;
      accessLog.OID = 4242;
      service.addNoActionAuditLog(accessLog);
      const posted = apiCoreServiceMock.addExitAccessLog.calls.mostRecent().args[0] as AccessLog;
      expect(posted.EntryLog).toBe(true);
      expect(posted.Action).toBeNull();
      expect(posted.OID).toBe(4242);
    });

    it('should emit what apiCoreService.addExitAccessLog emits (the id passes through the close-on-write tap)', () => {
      apiCoreServiceMock.addExitAccessLog.and.returnValue(of(9) as any);
      let emitted: unknown;
      service.addNoActionAuditLog(GetDefaultAccessLog()).subscribe((v) => (emitted = v));
      expect(emitted).toBe(9);
    });
  });

  // ─── close-on-write / keepOpen (AB#1778958) ──────────────────────────────────

  describe('addAuditLog – close on write vs keepOpen', () => {
    const finished = (): AccessLog => ({ ...GetDefaultAccessLog(), EntryLog: true, DataSaved: true });

    it('should post the exit (EntryLog false, OID = returned id) right after a finished-action row', () => {
      apiCoreServiceMock.addAccessLog.and.returnValues(of(77) as any, of(0) as any);
      service.addAuditLog(finished()).subscribe();

      expect(apiCoreServiceMock.addAccessLog).toHaveBeenCalledTimes(2);
      const exit = apiCoreServiceMock.addAccessLog.calls.argsFor(1)[0];
      expect(exit.EntryLog).toBeFalse();
      expect(exit.OID).toBe(77);
      expect(exit.DataSaved).toBeTrue();
    });

    it('should NOT post an exit when keepOpen is true — the page closes the row later', () => {
      apiCoreServiceMock.addAccessLog.and.returnValue(of(77) as any);
      service.addAuditLog(finished(), true).subscribe();
      expect(apiCoreServiceMock.addAccessLog).toHaveBeenCalledTimes(1);
    });

    it('should NOT post an exit when the returned id is not positive', () => {
      apiCoreServiceMock.addAccessLog.and.returnValue(of(0) as any);
      service.addAuditLog(finished()).subscribe();
      expect(apiCoreServiceMock.addAccessLog).toHaveBeenCalledTimes(1);
    });

    it('should NOT post an exit for an unfinished row (Access, DataSaved false)', () => {
      apiCoreServiceMock.addAccessLog.and.returnValue(of(77) as any);
      service.addAuditLog({ ...GetDefaultAccessLog(), EntryLog: true, DataSaved: false }).subscribe();
      expect(apiCoreServiceMock.addAccessLog).toHaveBeenCalledTimes(1);
    });

    it('should swallow a failed exit post (logged, not thrown)', () => {
      spyOn(console, 'error');
      apiCoreServiceMock.addAccessLog.and.returnValues(of(77) as any, throwError(() => new Error('x')) as any);
      expect(() => service.addAuditLog(finished()).subscribe()).not.toThrow();
      expect(console.error).toHaveBeenCalled();
    });
  });

  describe('addNoActionAuditLog – close on write vs keepOpen', () => {
    const finished = (): AccessLog => ({ ...GetDefaultAccessLog(), EntryLog: true, DataSaved: true });

    it('should post the exit through addExitAccessLog (blank-Action door) for a finished row', () => {
      apiCoreServiceMock.addExitAccessLog.and.returnValues(of(55) as any, of(0) as any);
      service.addNoActionAuditLog(finished()).subscribe();

      expect(apiCoreServiceMock.addExitAccessLog).toHaveBeenCalledTimes(2);
      expect(apiCoreServiceMock.addAccessLog).not.toHaveBeenCalled();
      const exit = apiCoreServiceMock.addExitAccessLog.calls.argsFor(1)[0];
      expect(exit.EntryLog).toBeFalse();
      expect(exit.OID).toBe(55);
    });

    it('should NOT post an exit when keepOpen is true', () => {
      apiCoreServiceMock.addExitAccessLog.and.returnValue(of(55) as any);
      service.addNoActionAuditLog(finished(), true).subscribe();
      expect(apiCoreServiceMock.addExitAccessLog).toHaveBeenCalledTimes(1);
    });

    it('should NOT post an exit when the returned id is not positive or the row is unfinished', () => {
      apiCoreServiceMock.addExitAccessLog.and.returnValue(of(0) as any);
      service.addNoActionAuditLog(finished()).subscribe();
      expect(apiCoreServiceMock.addExitAccessLog).toHaveBeenCalledTimes(1);

      apiCoreServiceMock.addExitAccessLog.calls.reset();
      apiCoreServiceMock.addExitAccessLog.and.returnValue(of(55) as any);
      service.addNoActionAuditLog({ ...GetDefaultAccessLog(), EntryLog: true, DataSaved: false }).subscribe();
      expect(apiCoreServiceMock.addExitAccessLog).toHaveBeenCalledTimes(1);
    });

    it('should swallow a failed exit post (logged, not thrown)', () => {
      spyOn(console, 'error');
      apiCoreServiceMock.addExitAccessLog.and.returnValues(of(55) as any, throwError(() => new Error('x')) as any);
      expect(() => service.addNoActionAuditLog(finished()).subscribe()).not.toThrow();
      expect(console.error).toHaveBeenCalled();
    });
  });

  // ─── setAccessLogAction – accessLog initialisation ───────────────────────────

  describe('setAccessLogAction – accessLog parameter', () => {
    it('should create a default AccessLog when none is provided', () => {
      const result = service.setAccessLogAction(AccessLogAction.Access);
      expect(result).toBeDefined();
    });

    it('should mutate and return the same AccessLog object when one is provided', () => {
      const existing: AccessLog = GetDefaultAccessLog();
      const result = service.setAccessLogAction(AccessLogAction.Modify, 42, existing);
      expect(result).toBe(existing);
    });
  });

  // ─── setAccessLogAction – AccessLogAction.Access ─────────────────────────────

  describe('setAccessLogAction – Access', () => {
    let result: AccessLog;

    beforeEach(() => {
      result = service.setAccessLogAction(AccessLogAction.Access, 55);
    });

    it('should set Action to Access', () => {
      expect(result.Action).toBe(AccessLogAction.Access);
    });

    it('should set DataSaved to false', () => {
      expect(result.DataSaved).toBeFalse();
    });

    it('should set EntryLog to true', () => {
      expect(result.EntryLog).toBeTrue();
    });

    it('should set OID to the provided value', () => {
      expect(result.OID).toBe(55);
    });
  });

  // ─── setAccessLogAction – AccessLogAction.Modify ─────────────────────────────

  describe('setAccessLogAction – Modify', () => {
    let result: AccessLog;

    beforeEach(() => {
      result = service.setAccessLogAction(AccessLogAction.Modify, 99);
    });

    it('should set Action to Modify', () => {
      expect(result.Action).toBe(AccessLogAction.Modify);
    });

    it('should set DataSaved to true', () => {
      expect(result.DataSaved).toBeTrue();
    });

    it('should set EntryLog to false', () => {
      expect(result.EntryLog).toBeFalse();
    });

    it('should set OID to the provided value', () => {
      expect(result.OID).toBe(99);
    });
  });

  // ─── setAccessLogAction – AccessLogAction.Cancel ─────────────────────────────

  describe('setAccessLogAction – Cancel', () => {
    let result: AccessLog;

    beforeEach(() => {
      result = service.setAccessLogAction(AccessLogAction.Cancel, 77);
    });

    // AB#1778958: closing with an entry row exits it as Access (Data Saved No); with no entry row there is nothing
    // to close, so the empty (null Action) close is kept.
    it('should set Action to Access when there is an entry row to close', () => {
      expect(result.Action).toBe(AccessLogAction.Access);
    });

    it('should set Action to null when there is no entry row to close', () => {
      expect(service.setAccessLogAction(AccessLogAction.Cancel, 0).Action).toBeNull();
    });

    it('should set DataSaved to false', () => {
      expect(result.DataSaved).toBeFalse();
    });

    it('should set EntryLog to false', () => {
      expect(result.EntryLog).toBeFalse();
    });

    it('should set OID to the provided value', () => {
      expect(result.OID).toBe(77);
    });
  });

  // ─── setAccessLogAction – AccessLogAction.Delete ─────────────────────────────

  describe('setAccessLogAction – Delete', () => {
    let result: AccessLog;

    beforeEach(() => {
      result = service.setAccessLogAction(AccessLogAction.Delete, 88);
    });

    it('should set Action to Delete', () => {
      expect(result.Action).toBe(AccessLogAction.Delete);
    });

    it('should set DataSaved to true', () => {
      expect(result.DataSaved).toBeTrue();
    });

    it('should set EntryLog to false', () => {
      expect(result.EntryLog).toBeFalse();
    });

    it('should set OID to the provided value', () => {
      expect(result.OID).toBe(88);
    });

    it('should set DataDeletedUsingFunction to true', () => {
      expect(result.DataDeletedUsingFunction).toBeTrue();
    });
  });

  // ─── setAccessLogAction – AccessLogAction.Create ─────────────────────────────

  describe('setAccessLogAction – Create (OID provided / truthy)', () => {
    let result: AccessLog;

    beforeEach(() => {
      result = service.setAccessLogAction(AccessLogAction.Create, 50);
    });

    it('should set Action to Create', () => {
      expect(result.Action).toBe(AccessLogAction.Create);
    });

    it('should set DataSaved to true when OID is truthy', () => {
      expect(result.DataSaved).toBeTrue();
    });

    it('should set EntryLog to false when OID is truthy', () => {
      expect(result.EntryLog).toBeFalse();
    });

    it('should set OID to the provided value', () => {
      expect(result.OID).toBe(50);
    });
  });

  describe('setAccessLogAction – Create (OID undefined)', () => {
    let result: AccessLog;

    beforeEach(() => {
      result = service.setAccessLogAction(AccessLogAction.Create);
    });

    it('should set Action to Create', () => {
      expect(result.Action).toBe(AccessLogAction.Create);
    });

    it('should set DataSaved to false', () => {
      expect(result.DataSaved).toBeFalse();
    });

    it('should set EntryLog to true', () => {
      expect(result.EntryLog).toBeTrue();
    });
  });

  describe('setAccessLogAction – Create (OID = 0, falsy)', () => {
    let result: AccessLog;

    beforeEach(() => {
      result = service.setAccessLogAction(AccessLogAction.Create, 0);
    });

    it('should set DataSaved to false when OID is 0', () => {
      expect(result.DataSaved).toBeFalse();
    });

    it('should set EntryLog to true when OID is 0', () => {
      expect(result.EntryLog).toBeTrue();
    });
  });

  // ─── setAccessLogAction – default case ───────────────────────────────────────

  describe('setAccessLogAction – default (unknown action)', () => {
    let result: AccessLog;

    beforeEach(() => {
      result = service.setAccessLogAction('UNKNOWN_ACTION' as AccessLogAction);
    });

    it('should set Action to null', () => {
      expect(result.Action).toBeNull();
    });

    it('should set DataSaved to false', () => {
      expect(result.DataSaved).toBeFalse();
    });

    it('should set EntryLog to true', () => {
      expect(result.EntryLog).toBeTrue();
    });
  });
});
