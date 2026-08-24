import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { CoreService, NeonatalService, QMService } from 'projects/cm-midas-api';
import { LockingService } from 'src/cm-services/public-api';

describe('LockingService', () => {
  let service: LockingService;
  let apiCoreServiceSpy: jasmine.SpyObj<CoreService>;
  let apiQMServiceSpy: jasmine.SpyObj<QMService>;
  let apiNeonatalServiceSpy: jasmine.SpyObj<NeonatalService>;

  beforeEach(() => {
    apiCoreServiceSpy = jasmine.createSpyObj<CoreService>('CoreService', [
      'lock',
      'unlockFunction',
      'checkLockInfo',
    ]);
    apiQMServiceSpy = jasmine.createSpyObj<QMService>('QMService', ['getObstetricsLockStatus']);
    apiNeonatalServiceSpy = jasmine.createSpyObj<NeonatalService>('NeonatalService', ['getNeonatalLockStatus']);
    apiQMServiceSpy = jasmine.createSpyObj<QMService>('QMService', [
      'getObstetricsLockStatus',
      'getCriticalCareLockStatus',
    ]);

    apiCoreServiceSpy.lock.and.returnValue(of(null) as any);
    apiCoreServiceSpy.unlockFunction.and.returnValue(of(null) as any);
    apiCoreServiceSpy.checkLockInfo.and.returnValue(of(null) as any);
    apiQMServiceSpy.getObstetricsLockStatus.and.returnValue(of(null) as any);
    apiNeonatalServiceSpy.getNeonatalLockStatus.and.returnValue(of(null) as any);
    apiQMServiceSpy.getCriticalCareLockStatus.and.returnValue(of(null) as any);

    TestBed.configureTestingModule({
      providers: [
        LockingService,
        { provide: CoreService, useValue: apiCoreServiceSpy },
        { provide: QMService, useValue: apiQMServiceSpy },
        { provide: NeonatalService, useValue: apiNeonatalServiceSpy },
      ],
    });

    service = TestBed.inject(LockingService);
  });

  // ─── INITIAL STATE ────────────────────────────────────────────────────────

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  // ─── setLock ──────────────────────────────────────────────────────────────

  describe('setLock', () => {
    it('should delegate to apiCoreService.lock', () => {
      service.setLock('FILE', 1, 'FUNC');
      expect(apiCoreServiceSpy.lock).toHaveBeenCalled();
    });

    it('should call lock with the correct file, oid and functionCode', () => {
      service.setLock('MIDAS', 42, 'URE');
      expect(apiCoreServiceSpy.lock).toHaveBeenCalledWith('MIDAS', 42, 'URE');
    });

    it('should default functionCode to empty string when not provided', () => {
      service.setLock('MIDAS', 10);
      expect(apiCoreServiceSpy.lock).toHaveBeenCalledWith('MIDAS', 10, '');
    });

    it('should return the Observable from apiCoreService.lock', () => {
      const mockObs = of({ LockID: 99 }) as any;
      apiCoreServiceSpy.lock.and.returnValue(mockObs);
      expect(service.setLock('F', 1)).toBe(mockObs);
    });
  });

  // ─── removeLock ───────────────────────────────────────────────────────────

  describe('removeLock', () => {
    it('should call unlockFunction when lockID is truthy', () => {
      service.removeLock(1);
      expect(apiCoreServiceSpy.unlockFunction).toHaveBeenCalled();
    });

    it('should call unlockFunction with the correct { LockID } payload', () => {
      service.removeLock(123);
      expect(apiCoreServiceSpy.unlockFunction).toHaveBeenCalledWith({ LockID: 123 });
    });

    it('should NOT call unlockFunction when lockID is 0 (falsy)', () => {
      service.removeLock(0);
      expect(apiCoreServiceSpy.unlockFunction).not.toHaveBeenCalled();
    });

    it('should NOT call unlockFunction when lockID is null', () => {
      service.removeLock(null);
      expect(apiCoreServiceSpy.unlockFunction).not.toHaveBeenCalled();
    });

    it('should NOT call unlockFunction when lockID is undefined', () => {
      service.removeLock(undefined);
      expect(apiCoreServiceSpy.unlockFunction).not.toHaveBeenCalled();
    });

    it('should not throw regardless of lockID value', () => {
      expect(() => service.removeLock(0)).not.toThrow();
      expect(() => service.removeLock(5)).not.toThrow();
    });
  });

  // ─── lockCheck ────────────────────────────────────────────────────────────

  describe('lockCheck', () => {
    it('should delegate to apiCoreService.checkLockInfo', () => {
      service.lockCheck('MIDAS', 1);
      expect(apiCoreServiceSpy.checkLockInfo).toHaveBeenCalled();
    });

    it('should call checkLockInfo with the correct required args', () => {
      service.lockCheck('GLOBAL', 99, 5, 3);
      expect(apiCoreServiceSpy.checkLockInfo).toHaveBeenCalledWith('GLOBAL', 99, 5, 3);
    });

    it('should default sublfn to null when not provided', () => {
      service.lockCheck('REF', 7);
      expect(apiCoreServiceSpy.checkLockInfo).toHaveBeenCalledWith('REF', 7, null, null);
    });

    it('should default extfno to null when only sublfn is provided', () => {
      service.lockCheck('REF', 7, 2);
      expect(apiCoreServiceSpy.checkLockInfo).toHaveBeenCalledWith('REF', 7, 2, null);
    });

    it('should return the Observable from apiCoreService.checkLockInfo', () => {
      const mockObs = of({ IsLocked: true }) as any;
      apiCoreServiceSpy.checkLockInfo.and.returnValue(mockObs);
      expect(service.lockCheck('G', 1)).toBe(mockObs);
    });
  });

  // ─── obstetricsLockCheck ──────────────────────────────────────────────────

  describe('obstetricsLockCheck', () => {
    it('should delegate to apiQMService.getObstetricsLockStatus', () => {
      service.obstetricsLockCheck(42);
      expect(apiQMServiceSpy.getObstetricsLockStatus).toHaveBeenCalled();
    });

    it('should call getObstetricsLockStatus with the encounterOID', () => {
      service.obstetricsLockCheck(777);
      expect(apiQMServiceSpy.getObstetricsLockStatus).toHaveBeenCalledWith(777);
    });

    it('should return the Observable from apiQMService.getObstetricsLockStatus', () => {
      const mockObs = of({ Result: 'Locked' }) as any;
      apiQMServiceSpy.getObstetricsLockStatus.and.returnValue(mockObs);
      expect(service.obstetricsLockCheck(1)).toBe(mockObs);
    });
  });

  // ─── criticalCareLockCheck ────────────────────────────────────────────────
  //
  // The MIDCC record lock. Mirrors the obstetricsLockCheck block above, with the one difference Critical
  // Care actually has: it takes BOTH OIDs, because CriticalCareGet is EPISODE-keyed
  // (ServerFactory.vb:2071 CriticalCareGet(EncOID, EpOID, …)), where Obstetrics and Blood Bank resolve
  // from the encounter alone.
  //
  // This exists at all because of CF-024: the generic lockCheck('MIDCC', episodeOID || encounterOID, …)
  // would name MIDCC record #episodeOID — a different record — and answer "Not Locked" forever.

  describe('criticalCareLockCheck', () => {
    it('should delegate to apiQMService.getCriticalCareLockStatus', () => {
      service.criticalCareLockCheck(42, 7);
      expect(apiQMServiceSpy.getCriticalCareLockStatus).toHaveBeenCalled();
    });

    it('should call getCriticalCareLockStatus with BOTH the encounterOID and the episodeOID', () => {
      service.criticalCareLockCheck(777, 888);
      expect(apiQMServiceSpy.getCriticalCareLockStatus).toHaveBeenCalledWith(777, 888);
    });

    it('should return the Observable from apiQMService.getCriticalCareLockStatus', () => {
      const mockObs = of({ Result: 'Locked' }) as any;
      apiQMServiceSpy.getCriticalCareLockStatus.and.returnValue(mockObs);
      expect(service.criticalCareLockCheck(1, 2)).toBe(mockObs);
    });

    // A NEW episode has no OID yet, so 0 must pass straight through — the server resolves the record.
    it('should pass an episodeOID of 0 through for a new episode', () => {
      service.criticalCareLockCheck(777, 0);
      expect(apiQMServiceSpy.getCriticalCareLockStatus).toHaveBeenCalledWith(777, 0);
    });

    // Regression: the two QM lock checks must stay distinct endpoints.
    it('should NOT route through the Obstetrics lock check', () => {
      service.criticalCareLockCheck(777, 888);
      expect(apiQMServiceSpy.getObstetricsLockStatus).not.toHaveBeenCalled();
    });

    // Regression: it must not fall back to the generic record-lock endpoint (CF-024).
    it('should NOT route through the generic checkLockInfo (CF-024)', () => {
      service.criticalCareLockCheck(777, 888);
      expect(apiCoreServiceSpy.checkLockInfo).not.toHaveBeenCalled();
    });
  });

  // ─── getFocusLockedTitle ──────────────────────────────────────────────────

  describe('getFocusLockedTitle', () => {
    it('should return "Record is Locked" when message starts with "Focus definition for"', () => {
      expect(service.getFocusLockedTitle('Focus definition for MyForm')).toBe('Record is Locked');
    });

    it('should return "Event is Locked" for messages that do NOT start with "Focus definition for"', () => {
      expect(service.getFocusLockedTitle('Record currently being processed by John Doe.')).toBe('Event is Locked');
    });

    it('should return "Event is Locked" for any other arbitrary message', () => {
      expect(service.getFocusLockedTitle('Some unknown lock message')).toBe('Event is Locked');
    });

    it('should return "Event is Locked" for an empty string', () => {
      expect(service.getFocusLockedTitle('')).toBe('Event is Locked');
    });
  });

  // ─── getFocusLockedMessage ────────────────────────────────────────────────

  describe('getFocusLockedMessage', () => {
    it('should return the original message unchanged when it starts with "Focus definition for"', () => {
      const msg = 'Focus definition for MyForm is currently being modified.';
      expect(service.getFocusLockedMessage(msg)).toBe(msg);
    });

    it('should rebuild message when it starts with "Record currently being processed by"', () => {
      const lockMessage = 'Record currently being processed by John Doe.';
      const result = service.getFocusLockedMessage(lockMessage);
      expect(result).toContain('Locked by John Doe');
      expect(result).toContain('New Events cannot be created');
      expect(result).toContain('Please try again later');
    });

    it('should extract user name starting at position 36 (dropping trailing period)', () => {
      // "Record currently being processed by " is 36 chars
      const lockMessage = 'Record currently being processed by Jane Smith.';
      const result = service.getFocusLockedMessage(lockMessage);
      expect(result).toContain('(Locked by Jane Smith)');
    });

    it('should return the original message unchanged when neither condition matches', () => {
      const other = 'Some other lock message that matches no prefix.';
      expect(service.getFocusLockedMessage(other)).toBe(other);
    });

    it('rebuilt message should contain the full expected HTML format', () => {
      const lockMessage = 'Record currently being processed by TEST,USER.';
      const result = service.getFocusLockedMessage(lockMessage);
      expect(result).toBe(
        '(Locked by TEST,USER)<br />' +
        'New Events cannot be created while Events for the same Patient or<br />' +
        'Process are locked for Editing.<br /><br />' +
        'Please try again later.'
      );
    });
  });
});
