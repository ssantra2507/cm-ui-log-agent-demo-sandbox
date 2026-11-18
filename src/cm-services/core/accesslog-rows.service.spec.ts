import { TestBed } from '@angular/core/testing';
import { AccessLog, AccessLogAction } from 'projects/cm-midas-api';
import { of, Subject, throwError } from 'rxjs';
import { GetDefaultAccessLog } from 'src/cm-model/public-api';
import { AccessLogRowsService, accessLogPillScope } from './accesslog-rows.service';
import { AccessLogService } from './accesslog.service';

const STORAGE_KEY = 'AccessLogOpenRows';

describe('AccessLogRowsService (AB#1778958)', () => {
  let service: AccessLogRowsService;
  let accessLogService: jasmine.SpyObj<AccessLogService>;

  const row = (action: AccessLogAction = AccessLogAction.Access, extra: Partial<AccessLog> = {}): AccessLog => ({
    ...GetDefaultAccessLog(),
    Action: action,
    ...extra,
  });

  const create = (): AccessLogRowsService => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [{ provide: AccessLogService, useValue: accessLogService }],
    });
    return TestBed.inject(AccessLogRowsService);
  };

  beforeEach(() => {
    sessionStorage.removeItem(STORAGE_KEY);
    accessLogService = jasmine.createSpyObj('AccessLogService', ['addAuditLog', 'addNoActionAuditLog']);
    accessLogService.addAuditLog.and.callFake((() => of(100)) as never);
    accessLogService.addNoActionAuditLog.and.callFake((() => of(200)) as never);
    service = create();
  });

  afterEach(() => sessionStorage.removeItem(STORAGE_KEY));

  it('accessLogPillScope should key a scope by pill index', () => {
    expect(accessLogPillScope(3)).toBe('pill:3');
  });

  describe('openRow', () => {
    it('should post the row as an open entry (keepOpen) and emit the ^MPLOG id', () => {
      let id: number;
      service.openRow('pill:1', row()).subscribe((v) => (id = v));

      const [posted, keepOpen] = accessLogService.addAuditLog.calls.mostRecent().args;
      expect(posted.EntryLog).toBeTrue();
      expect(keepOpen).toBeTrue();
      expect(id).toBe(100);
      expect(service.hasOpenRows('pill:1')).toBeTrue();
    });

    it('should use the blank-Action door when noAction is set', () => {
      service.openRow('pill:1', row(), true).subscribe();
      expect(accessLogService.addNoActionAuditLog).toHaveBeenCalledWith(jasmine.objectContaining({ EntryLog: true }), true);
      expect(accessLogService.addAuditLog).not.toHaveBeenCalled();
    });

    it('should close a row with no scope as soon as it is written (no page to close it)', () => {
      service.openRow(null, row()).subscribe();

      expect(accessLogService.addAuditLog).toHaveBeenCalledTimes(2);
      const exit = accessLogService.addAuditLog.calls.argsFor(1)[0];
      expect(exit.EntryLog).toBeFalse();
      expect(exit.OID).toBe(100);
    });

    it('should drop the row and surface the error when the entry post fails', () => {
      accessLogService.addAuditLog.and.returnValue(throwError(() => new Error('boom')) as never);
      let error: unknown;
      service.openRow('pill:1', row()).subscribe({ error: (e) => (error = e) });

      expect(error).toBeTruthy();
      expect(service.hasOpenRows('pill:1')).toBeFalse();
    });

    it('should not keep a row whose returned id is not positive', () => {
      accessLogService.addAuditLog.and.returnValue(of(0) as never);
      service.openRow('pill:1', row()).subscribe();
      expect(service.isTrackedRow('pill:1', 0)).toBeFalse();
      expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
    });

    it('should tolerate a post that returns nothing', () => {
      accessLogService.addAuditLog.and.returnValue(undefined as never);
      expect(() => service.openRow('pill:1', row()).subscribe()).not.toThrow();
    });
  });

  describe('hasOpenRows / isTrackedRow', () => {
    it('should report an in-flight row as open but not yet tracked', () => {
      accessLogService.addAuditLog.and.returnValue(new Subject<number>() as never);
      service.openRow('pill:1', row()).subscribe();
      expect(service.hasOpenRows('pill:1')).toBeTrue();
      expect(service.isTrackedRow('pill:1', 100)).toBeFalse();
    });

    it('should track a written row by id, and only within its own scope', () => {
      service.openRow('pill:1', row()).subscribe();
      expect(service.isTrackedRow('pill:1', 100)).toBeTrue();
      expect(service.isTrackedRow('pill:2', 100)).toBeFalse();
      expect(service.isTrackedRow('pill:1', -1)).toBeFalse();
    });

    it('should report no rows for an unknown scope', () => {
      expect(service.hasOpenRows('pill:9')).toBeFalse();
    });
  });

  describe('closeScope', () => {
    it('should post one exit per row, each re-sending its own Action with EntryLog false and OID = its id', () => {
      let next = 10;
      accessLogService.addAuditLog.and.callFake((() => of(next++)) as never);
      service.openRow('pill:1', row(AccessLogAction.Access)).subscribe();
      service.openRow('pill:1', row(AccessLogAction.Modify, { DataSaved: true })).subscribe();
      accessLogService.addAuditLog.calls.reset();

      service.closeScope('pill:1');

      expect(accessLogService.addAuditLog).toHaveBeenCalledTimes(2);
      const exits = accessLogService.addAuditLog.calls.allArgs().map((a) => a[0]);
      expect(exits.map((e) => e.Action)).toEqual([AccessLogAction.Access, AccessLogAction.Modify]);
      expect(exits.map((e) => e.OID)).toEqual([10, 11]);
      exits.forEach((e) => expect(e.EntryLog).toBeFalse());
      expect(service.hasOpenRows('pill:1')).toBeFalse();
    });

    it('should route a no-action row\'s exit through the blank-Action door', () => {
      service.openRow('pill:1', row(AccessLogAction.None), true).subscribe();
      accessLogService.addNoActionAuditLog.calls.reset();

      service.closeScope('pill:1');

      expect(accessLogService.addNoActionAuditLog).toHaveBeenCalledWith(
        jasmine.objectContaining({ EntryLog: false, OID: 200 })
      );
    });

    it('should also close sub-scopes (<scope>:<part>) but not a sibling pill whose key merely starts the same', () => {
      service.openRow('pill:1', row()).subscribe();
      service.openRow('pill:1:tab:SD', row()).subscribe();
      service.openRow('pill:10', row()).subscribe();
      accessLogService.addAuditLog.calls.reset();

      service.closeScope('pill:1');

      expect(accessLogService.addAuditLog).toHaveBeenCalledTimes(2);
      expect(service.hasOpenRows('pill:1')).toBeFalse();
      expect(service.hasOpenRows('pill:1:tab:SD')).toBeFalse();
      expect(service.hasOpenRows('pill:10')).toBeTrue();
    });

    it('should be safe to call twice — the second call posts nothing', () => {
      service.openRow('pill:1', row()).subscribe();
      service.closeScope('pill:1');
      accessLogService.addAuditLog.calls.reset();

      service.closeScope('pill:1');
      expect(accessLogService.addAuditLog).not.toHaveBeenCalled();
    });

    it('should close a row still in flight as soon as its id arrives', () => {
      const entry = new Subject<number>();
      accessLogService.addAuditLog.and.returnValue(entry as never);
      service.openRow('pill:1', row()).subscribe();

      service.closeScope('pill:1');
      expect(accessLogService.addAuditLog).toHaveBeenCalledTimes(1); // only the entry so far

      accessLogService.addAuditLog.and.callFake((() => of(0)) as never);
      entry.next(42);

      expect(accessLogService.addAuditLog).toHaveBeenCalledTimes(2);
      expect(accessLogService.addAuditLog.calls.mostRecent().args[0]).toEqual(
        jasmine.objectContaining({ EntryLog: false, OID: 42 })
      );
    });

    it('should log, not throw, when an exit post fails', () => {
      spyOn(console, 'error');
      service.openRow('pill:1', row()).subscribe();
      accessLogService.addAuditLog.and.returnValue(throwError(() => new Error('x')) as never);

      expect(() => service.closeScope('pill:1')).not.toThrow();
      expect(console.error).toHaveBeenCalled();
    });

    it('should do nothing for an unknown scope', () => {
      service.closeScope('pill:404');
      expect(accessLogService.addAuditLog).not.toHaveBeenCalled();
    });
  });

  // A caller that must not end the session before the exits are processed (logout) waits on the returned observable.
  describe('completion of a close', () => {
    const track = (obs: import('rxjs').Observable<void>) => {
      const state = { done: false, emitted: 0 };
      obs.subscribe({ next: () => state.emitted++, complete: () => (state.done = true) });
      return state;
    };

    it('should complete at once when there is nothing to close', () => {
      expect(track(service.closeScope('pill:404')).done).toBeTrue();
      expect(track(service.closeAllScopes()).done).toBeTrue();
    });

    it('should complete once the exit post has finished, not before', () => {
      service.openRow('pill:1', row()).subscribe();
      const exit = new Subject<number>();
      accessLogService.addAuditLog.and.returnValue(exit as never);

      const state = track(service.closeScope('pill:1'));
      expect(state.done).toBeFalse();

      exit.next(0);
      exit.complete();
      expect(state.done).toBeTrue();
    });

    it('should complete when an exit post fails (the failure is logged, never blocks the caller)', () => {
      spyOn(console, 'error');
      service.openRow('pill:1', row()).subscribe();
      accessLogService.addAuditLog.and.returnValue(throwError(() => new Error('401')) as never);

      expect(track(service.closeScope('pill:1')).done).toBeTrue();
      expect(console.error).toHaveBeenCalled();
    });

    it('should wait for every row of every scope', () => {
      service.openRow('pill:1', row()).subscribe();
      service.openRow('pill:2', row()).subscribe();
      const exits = [new Subject<number>(), new Subject<number>()];
      accessLogService.addAuditLog.and.returnValues(exits[0] as never, exits[1] as never);

      const state = track(service.closeAllScopes());
      exits[0].complete();
      expect(state.done).toBeFalse();
      exits[1].complete();
      expect(state.done).toBeTrue();
    });

    it('should wait for a row still in flight until its exit has been sent', () => {
      const entry = new Subject<number>();
      accessLogService.addAuditLog.and.returnValue(entry as never);
      service.openRow('pill:1', row()).subscribe();

      const state = track(service.closeScope('pill:1'));
      expect(state.done).toBeFalse();

      const exit = new Subject<number>();
      accessLogService.addAuditLog.and.returnValue(exit as never);
      entry.next(42);
      expect(state.done).toBeFalse(); // id arrived, exit posted but not finished

      exit.complete();
      expect(state.done).toBeTrue();
    });

    it('should complete when the entry of a row closed in flight fails (there is no exit to send)', () => {
      const entry = new Subject<number>();
      accessLogService.addAuditLog.and.returnValue(entry as never);
      service.openRow('pill:1', row()).subscribe({ error: () => undefined });

      const state = track(service.closeScope('pill:1'));
      entry.error(new Error('boom'));
      expect(state.done).toBeTrue();
    });

    it('should complete when the in-flight rows are discarded instead', () => {
      const entry = new Subject<number>();
      accessLogService.addAuditLog.and.returnValue(entry as never);
      service.openRow('pill:1', row()).subscribe();
      service.discardAllScopes();
      entry.next(9);
      expect(accessLogService.addAuditLog).toHaveBeenCalledTimes(1); // only the entry - no exit
    });
  });

  describe('closePillScope / closeAllScopes', () => {
    it('closePillScope should close the rows of that pill only', () => {
      service.openRow('pill:1', row()).subscribe();
      service.openRow('pill:2', row()).subscribe();

      service.closePillScope(1);

      expect(service.hasOpenRows('pill:1')).toBeFalse();
      expect(service.hasOpenRows('pill:2')).toBeTrue();
    });

    it('closeAllScopes should close every open page', () => {
      service.openRow('pill:1', row()).subscribe();
      service.openRow('pill:2', row()).subscribe();
      service.openRow('pill:2:tab:CS', row()).subscribe();
      accessLogService.addAuditLog.calls.reset();

      service.closeAllScopes();

      expect(accessLogService.addAuditLog).toHaveBeenCalledTimes(3);
      expect(service.hasOpenRows('pill:1')).toBeFalse();
      expect(service.hasOpenRows('pill:2')).toBeFalse();
      expect(service.hasOpenRows('pill:2:tab:CS')).toBeFalse();
    });
  });

  describe('discardAllScopes', () => {
    it('should forget every row without posting any exit', () => {
      service.openRow('pill:1', row()).subscribe();
      accessLogService.addAuditLog.calls.reset();

      service.discardAllScopes();

      expect(accessLogService.addAuditLog).not.toHaveBeenCalled();
      expect(service.hasOpenRows('pill:1')).toBeFalse();
      expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
    });

    it('should not post an exit for a row still in flight when its id later arrives', () => {
      const entry = new Subject<number>();
      accessLogService.addAuditLog.and.returnValue(entry as never);
      service.openRow('pill:1', row()).subscribe();
      service.discardAllScopes();
      accessLogService.addAuditLog.calls.reset();

      entry.next(5);
      expect(accessLogService.addAuditLog).not.toHaveBeenCalled();
    });
  });

  describe('retagAccessRow', () => {
    it('should retag the page\'s open Access row and keep it open', () => {
      service.openRow('pill:1', row(AccessLogAction.Access)).subscribe();

      expect(service.retagAccessRow('pill:1', { Action: AccessLogAction.Delete, DataSaved: true })).toBeTrue();
      accessLogService.addAuditLog.calls.reset();
      service.closeScope('pill:1');

      expect(accessLogService.addAuditLog.calls.mostRecent().args[0]).toEqual(
        jasmine.objectContaining({ Action: AccessLogAction.Delete, DataSaved: true, EntryLog: false, OID: 100 })
      );
    });

    it('should return false when the scope has no open Access row (or only a no-action row)', () => {
      expect(service.retagAccessRow('pill:1', { Action: AccessLogAction.Delete })).toBeFalse();
      service.openRow('pill:1', row(AccessLogAction.Access), true).subscribe();
      expect(service.retagAccessRow('pill:1', { Action: AccessLogAction.Delete })).toBeFalse();
      service.openRow('pill:1', row(AccessLogAction.Modify)).subscribe();
      expect(service.retagAccessRow('pill:1', { Action: AccessLogAction.Delete })).toBeFalse();
    });
  });

  describe('session storage ledger', () => {
    it('should mirror written rows so a refresh can still close them', () => {
      service.openRow('pill:1', row()).subscribe();
      const stored = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
      expect(stored['pill:1'][0].id).toBe(100);
    });

    it('should clear the stored ledger once every row is closed', () => {
      service.openRow('pill:1', row()).subscribe();
      service.closeScope('pill:1');
      expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
    });

    it('should restore stored rows in a new instance, and close them via closeAllScopes', () => {
      service.openRow('pill:1', row()).subscribe();
      const restored = create();
      accessLogService.addAuditLog.calls.reset();

      expect(restored.hasOpenRows('pill:1')).toBeTrue();
      restored.closeAllScopes();
      expect(accessLogService.addAuditLog).toHaveBeenCalledWith(jasmine.objectContaining({ EntryLog: false, OID: 100 }));
    });

    it('should ignore corrupt or empty stored data', () => {
      sessionStorage.setItem(STORAGE_KEY, '{not json');
      expect(() => create()).not.toThrow();

      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ 'pill:1': [], 'pill:2': 'nope' }));
      const fresh = create();
      expect(fresh.hasOpenRows('pill:1')).toBeFalse();
      expect(fresh.hasOpenRows('pill:2')).toBeFalse();
    });

    it('should not throw when session storage is unavailable', () => {
      spyOn(sessionStorage, 'setItem').and.throwError('quota');
      expect(() => service.openRow('pill:1', row()).subscribe()).not.toThrow();
    });
  });
});
