import { NgZone } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AccessLog, AccessLogAction, CoreService } from 'projects/cm-midas-api';
import { of } from 'rxjs';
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

    it('should return the observable produced by apiCoreService.addAccessLog', () => {
      const mockObs = of({ id: 1 });
      apiCoreServiceMock.addAccessLog.and.returnValue(mockObs as any);
      const result = service.addAuditLog(GetDefaultAccessLog());
      expect(result).toBe(mockObs);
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

    it('should return the observable produced by apiCoreService.addExitAccessLog', () => {
      const mockObs = of({ id: 9 });
      apiCoreServiceMock.addExitAccessLog.and.returnValue(mockObs as any);
      const result = service.addNoActionAuditLog(GetDefaultAccessLog());
      expect(result).toBe(mockObs);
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

    it('should set Action to null', () => {
      expect(result.Action).toBeNull();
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
