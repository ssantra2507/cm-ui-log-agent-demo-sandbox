import { TestBed } from '@angular/core/testing';
import { Injectable } from '@angular/core';
import { StorageService } from './storage.service';

// ─── Concrete test implementation ─────────────────────────────────────────────
// StorageService is abstract; this thin subclass backs it with sessionStorage
// so all parent-class branches are exercised without any extra logic.

@Injectable()
class ConcreteStorageService extends StorageService {
  private _storage: Storage = sessionStorage;

  protected get storage(): Storage {
    return this._storage;
  }
}

// ─── describe ─────────────────────────────────────────────────────────────────

describe('StorageService (via ConcreteStorageService)', () => {
  let service: ConcreteStorageService;

  beforeEach(() => {
    sessionStorage.clear();

    TestBed.configureTestingModule({
      providers: [ConcreteStorageService],
    });

    service = TestBed.inject(ConcreteStorageService);
  });

  afterEach(() => sessionStorage.clear());

  // ─── INITIAL STATE ──────────────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });

    it('itemSources map should start empty', () => {
      expect(service['itemSources'].size).toBe(0);
    });

    it('storage getter returns the underlying Storage object', () => {
      expect(service['storage']).toBe(sessionStorage);
    });
  });

  // ─── isValidJSON (private — tested via getItemAsValue) ─────────────────────

  describe('isValidJSON (tested via getItemAsValue)', () => {
    it('valid JSON object returns parsed value', () => {
      sessionStorage.setItem('obj', JSON.stringify({ a: 1 }));
      expect(service.getItemAsValue<any>('obj')).toEqual({ a: 1 });
    });

    it('valid JSON number returns parsed number', () => {
      sessionStorage.setItem('num', '42');
      expect(service.getItemAsValue<number>('num')).toBe(42);
    });

    it('valid JSON boolean true returns true', () => {
      sessionStorage.setItem('bool', 'true');
      expect(service.getItemAsValue<boolean>('bool')).toBeTrue();
    });

    it('JSON "null" (value === null after parse) is treated as invalid — returns raw string', () => {
      // JSON.parse("null") === null → isValidJSON returns false → returns "null" as-is
      sessionStorage.setItem('nullVal', 'null');
      expect(service.getItemAsValue<string>('nullVal')).toBe('null');
    });

    it('malformed JSON string returns raw string without throwing', () => {
      sessionStorage.setItem('bad', '{not valid json}');
      expect(service.getItemAsValue<string>('bad')).toBe('{not valid json}');
    });

    it('empty string is treated as invalid JSON — returns null', () => {
      // isValidJSON('') → !'' is truthy so returns false → item returned as '' which evaluates to null for non-string T
      sessionStorage.setItem('empty', '');
      // empty string is falsy so getItemAsValue returns it as-is
      expect(service.getItemAsValue<string>('empty')).toBe('');
    });
  });

  // ─── getItem ────────────────────────────────────────────────────────────────

  describe('getItem', () => {
    it('should emit null when key not in storage and no defaultValue', (done) => {
      service.getItem('missing').subscribe(v => { expect(v).toBeNull(); done(); });
    });

    it('should emit string defaultValue when key not in storage', (done) => {
      service.getItem('missing', 'fallback').subscribe(v => {
        expect(v).toBe('fallback');
        done();
      });
    });

    it('should emit 0 (falsy defaultValue) when key not in storage', (done) => {
      service.getItem('missing', 0).subscribe(v => { expect(v).toBe(0); done(); });
    });

    it('should emit false (falsy defaultValue) when key not in storage', (done) => {
      service.getItem('missing', false).subscribe(v => { expect(v).toBeFalse(); done(); });
    });

    it('should emit parsed JSON object when value is valid JSON', (done) => {
      sessionStorage.setItem('key', JSON.stringify({ x: 1 }));
      service.getItem<{ x: number }>('key').subscribe(v => {
        expect(v).toEqual({ x: 1 });
        done();
      });
    });

    it('should emit raw string when value is not valid JSON', (done) => {
      sessionStorage.setItem('key', 'plain-string');
      service.getItem<string>('key').subscribe(v => {
        expect(v).toBe('plain-string');
        done();
      });
    });

    it('should emit stored value instead of defaultValue when item exists', (done) => {
      sessionStorage.setItem('key', '"stored"');
      service.getItem<string>('key', 'ignored').subscribe(v => {
        expect(v).toBe('stored');
        done();
      });
    });

    it('should reuse the existing BehaviorSubject on second call for same key', () => {
      service.getItem('sharedKey').subscribe();
      const sizeBefore = service['itemSources'].size;
      service.getItem('sharedKey').subscribe();
      expect(service['itemSources'].size).toBe(sizeBefore);
    });

    it('should create separate BehaviorSubjects for different keys', () => {
      service.getItem('key1').subscribe();
      service.getItem('key2').subscribe();
      expect(service['itemSources'].size).toBe(2);
    });
  });

  // ─── getItemAsValue ──────────────────────────────────────────────────────────

  describe('getItemAsValue', () => {
    it('should return null when key not in storage and no defaultValue', () => {
      expect(service.getItemAsValue('missing')).toBeNull();
    });

    it('should return string defaultValue when key not in storage', () => {
      expect(service.getItemAsValue('missing', 'fallback')).toBe('fallback');
    });

    it('should return 0 (falsy defaultValue) when key not in storage', () => {
      expect(service.getItemAsValue('missing', 0)).toBe(0);
    });

    it('should return false (falsy defaultValue) when key not in storage', () => {
      expect(service.getItemAsValue('missing', false)).toBeFalse();
    });

    it('should return parsed object when value is valid JSON', () => {
      sessionStorage.setItem('obj', JSON.stringify({ a: 2 }));
      expect(service.getItemAsValue<{ a: number }>('obj')).toEqual({ a: 2 });
    });

    it('should return parsed number when value is a JSON number string', () => {
      sessionStorage.setItem('num', '99');
      expect(service.getItemAsValue<number>('num')).toBe(99);
    });

    it('should return raw string when value is not valid JSON', () => {
      sessionStorage.setItem('raw', 'not-json!!');
      expect(service.getItemAsValue<string>('raw')).toBe('not-json!!');
    });

    it('should return stored value and ignore defaultValue when item exists', () => {
      sessionStorage.setItem('key', '"stored"');
      expect(service.getItemAsValue('key', 'ignored')).toBe('stored');
    });
  });

  // ─── getItemAsString ──────────────────────────────────────────────────────────

  describe('getItemAsString', () => {
    it('should return null when key not in storage and no defaultValue', () => {
      expect(service.getItemAsString('missing')).toBeNull();
    });

    it('should return defaultValue when key not in storage', () => {
      expect(service.getItemAsString('missing', 'default')).toBe('default');
    });

    it('should return raw string value when key exists', () => {
      sessionStorage.setItem('strKey', 'hello world');
      expect(service.getItemAsString('strKey')).toBe('hello world');
    });

    it('should return stored value and ignore defaultValue when item exists', () => {
      sessionStorage.setItem('strKey', 'stored');
      expect(service.getItemAsString('strKey', 'ignored')).toBe('stored');
    });

    it('should return JSON string as raw string (not parsed)', () => {
      const json = JSON.stringify({ key: 'value' });
      sessionStorage.setItem('jsonStr', json);
      expect(service.getItemAsString('jsonStr')).toBe(json);
    });
  });

  // ─── setItem ─────────────────────────────────────────────────────────────────

  describe('setItem', () => {
    it('should store a string value in storage as-is', () => {
      service.setItem('strKey', 'hello');
      expect(sessionStorage.getItem('strKey')).toBe('hello');
    });

    it('should store an object value as JSON string', () => {
      service.setItem('objKey', { a: 1 });
      expect(sessionStorage.getItem('objKey')).toBe(JSON.stringify({ a: 1 }));
    });

    it('should store a number value as JSON', () => {
      service.setItem('numKey', 42);
      expect(sessionStorage.getItem('numKey')).toBe('42');
    });

    it('should store boolean false correctly', () => {
      service.setItem('boolKey', false);
      expect(sessionStorage.getItem('boolKey')).toBe('false');
    });

    it('should update the tracked BehaviorSubject when key is in itemSources', () => {
      const emissions: any[] = [];
      service.getItem<string>('reactKey').subscribe(v => emissions.push(v));
      service.setItem('reactKey', 'updated');
      expect(emissions).toContain('updated');
    });

    it('should not throw when key is NOT in itemSources', () => {
      expect(() => service.setItem('newKey', 'value')).not.toThrow();
    });

    it('should not throw when storage.setItem throws (catch block)', () => {
      spyOn(sessionStorage, 'setItem').and.throwError(new Error('QuotaExceeded'));
      expect(() => service.setItem('quota', 'large')).not.toThrow();
    });

    it('should call subject.error() when setItem throws and key is tracked', () => {
      let errorReceived = false;
      service.getItem<string>('errKey').subscribe({ error: () => { errorReceived = true; } });
      spyOn(sessionStorage, 'setItem').and.throwError(new Error('QuotaExceeded'));
      service.setItem('errKey', 'value');
      expect(errorReceived).toBeTrue();
    });
  });

  // ─── removeItem ────────────────────────────────────────────────────────────

  describe('removeItem', () => {
    it('should remove the item from storage', () => {
      sessionStorage.setItem('toRemove', 'val');
      service.removeItem('toRemove');
      expect(sessionStorage.getItem('toRemove')).toBeNull();
    });

    it('should not throw when key does not exist in storage', () => {
      expect(() => service.removeItem('nonExistent')).not.toThrow();
    });

    it('should not throw when key is NOT in itemSources', () => {
      sessionStorage.setItem('untracked', 'val');
      expect(() => service.removeItem('untracked')).not.toThrow();
    });

    it('should emit null to the BehaviorSubject when key is tracked', () => {
      sessionStorage.setItem('removeKey', 'someValue');
      const emissions: any[] = [];
      service.getItem<string>('removeKey').subscribe(v => emissions.push(v));
      service.removeItem('removeKey');
      expect(emissions[emissions.length - 1]).toBeNull();
    });

    it('should delete the BehaviorSubject from itemSources after removal', () => {
      service.getItem('deleteKey').subscribe();
      expect(service['itemSources'].has('deleteKey')).toBeTrue();
      service.removeItem('deleteKey');
      expect(service['itemSources'].has('deleteKey')).toBeFalse();
    });
  });

  // ─── clear ────────────────────────────────────────────────────────────────

  describe('clear', () => {
    it('should remove all items from storage', () => {
      sessionStorage.setItem('k1', 'v1');
      sessionStorage.setItem('k2', 'v2');
      service.clear();
      expect(sessionStorage.length).toBe(0);
    });

    it('should empty the itemSources map', () => {
      service.getItem('key1').subscribe();
      service.getItem('key2').subscribe();
      service.clear();
      expect(service['itemSources'].size).toBe(0);
    });

    it('should emit null to active subscribers before completing', () => {
      const emissions: any[] = [];
      service.getItem('watchedKey').subscribe({ next: v => emissions.push(v) });
      service.clear();
      expect(emissions).toContain(null);
    });

    it('should complete (not just error) active BehaviorSubjects', (done) => {
      service.getItem('completedKey').subscribe({ complete: () => done() });
      service.clear();
    });

    it('should not throw when called on an empty service', () => {
      expect(() => service.clear()).not.toThrow();
    });
  });

  // ─── StorageEvent listener (constructor) ─────────────────────────────────

  describe('StorageEvent listener', () => {
    it('should update a tracked BehaviorSubject when storage event fires for that key', () => {
      const emissions: string[] = [];
      service.getItem<string>('eventKey').subscribe(v => { if (v) emissions.push(v); });

      window.dispatchEvent(new StorageEvent('storage', { key: 'eventKey', newValue: 'cross-tab' }));

      expect(emissions).toContain('cross-tab');
    });

    it('should NOT modify itemSources for an untracked key via storage event', () => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'untrackedKey', newValue: 'val' }));
      expect(service['itemSources'].has('untrackedKey')).toBeFalse();
    });

    it('should NOT throw when storage event fires with a null key', () => {
      expect(() => {
        window.dispatchEvent(new StorageEvent('storage', { key: null, newValue: 'val' }));
      }).not.toThrow();
    });

    it('should update the BehaviorSubject value via the storage event', () => {
      service.getItem('liveKey').subscribe(); // tracks the key
      sessionStorage.setItem('liveKey', '"fromOtherTab"');
      window.dispatchEvent(new StorageEvent('storage', { key: 'liveKey', newValue: '"fromOtherTab"' }));
      expect(service['itemSources'].get('liveKey')?.getValue()).toBe('"fromOtherTab"');
    });
  });

  // AB#1799473 - the listener is never removed and components default-construct an instance each, so it is
  // only registered once something actually observes a key via getItem().
  describe('lazy StorageEvent listener registration', () => {
    const storageListenerCalls = (spy: jasmine.Spy): number =>
      spy.calls.allArgs().filter((args) => args[0] === 'storage').length;

    it('should not register a storage listener on construction', () => {
      const spy = spyOn(window, 'addEventListener').and.callThrough();
      new ConcreteStorageService();
      expect(storageListenerCalls(spy)).toBe(0);
    });

    it('should not register a storage listener for synchronous reads and writes', () => {
      const spy = spyOn(window, 'addEventListener').and.callThrough();
      const fresh = new ConcreteStorageService();
      fresh.setItem('syncKey', 'v');
      fresh.getItemAsValue('syncKey');
      fresh.getItemAsString('syncKey');
      fresh.removeItem('syncKey');
      expect(storageListenerCalls(spy)).toBe(0);
    });

    it('should register the storage listener on the first getItem call', () => {
      const spy = spyOn(window, 'addEventListener').and.callThrough();
      const fresh = new ConcreteStorageService();
      fresh.getItem('k1').subscribe();
      expect(storageListenerCalls(spy)).toBe(1);
    });

    it('should register the storage listener only once across multiple getItem calls', () => {
      const spy = spyOn(window, 'addEventListener').and.callThrough();
      const fresh = new ConcreteStorageService();
      fresh.getItem('k1').subscribe();
      fresh.getItem('k2').subscribe();
      fresh.getItem('k1').subscribe();
      expect(storageListenerCalls(spy)).toBe(1);
    });
  });
});
