import { TestBed } from '@angular/core/testing';
import { LocalStorageService } from './local-storage.service';

describe('LocalStorageService', () => {
  let service: LocalStorageService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(LocalStorageService);
  });

  afterEach(() => {
    localStorage.clear();
  });

  // ─── INITIAL STATE ────────────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });

    it('storage getter should return localStorage', () => {
      expect(service['storage']).toBe(localStorage);
    });

    it('itemSources map should start empty', () => {
      expect(service['itemSources'].size).toBe(0);
    });
  });

  // ─── getItem ──────────────────────────────────────────────────────────────

  describe('getItem', () => {
    it('should emit null when key is not in storage and no defaultValue', (done) => {
      service.getItem('missing').subscribe((v) => {
        expect(v).toBeNull();
        done();
      });
    });

    it('should emit defaultValue (string) when key is not in storage', (done) => {
      service.getItem('missing', 'fallback').subscribe((v) => {
        expect(v).toBe('fallback');
        done();
      });
    });

    it('should emit defaultValue of 0 (falsy) when key is not in storage', (done) => {
      service.getItem('missing', 0).subscribe((v) => {
        expect(v).toBe(0);
        done();
      });
    });

    it('should emit defaultValue of false when key is not in storage', (done) => {
      service.getItem('missing', false).subscribe((v) => {
        expect(v).toBeFalse();
        done();
      });
    });

    it('should emit parsed object when value is valid JSON', (done) => {
      localStorage.setItem('objKey', JSON.stringify({ x: 1 }));
      service.getItem<{ x: number }>('objKey').subscribe((v) => {
        expect(v).toEqual({ x: 1 });
        done();
      });
    });

    it('should emit parsed number when value is a JSON number string', (done) => {
      localStorage.setItem('numKey', '42');
      service.getItem<number>('numKey').subscribe((v) => {
        expect(v).toBe(42);
        done();
      });
    });

    it('should emit raw string when value is not valid JSON', (done) => {
      localStorage.setItem('strKey', 'plain-string');
      service.getItem<string>('strKey').subscribe((v) => {
        expect(v).toBe('plain-string');
        done();
      });
    });

    it('should emit stored value over defaultValue when item exists', (done) => {
      localStorage.setItem('existKey', '"stored"');
      service.getItem<string>('existKey', 'ignored').subscribe((v) => {
        expect(v).toBe('stored');
        done();
      });
    });

    it('should NOT create a second BehaviorSubject when called twice for the same key', () => {
      service.getItem('sharedKey').subscribe();
      const sizeAfterFirst = service['itemSources'].size;
      service.getItem('sharedKey').subscribe();
      expect(service['itemSources'].size).toBe(sizeAfterFirst);
    });

    it('should create separate BehaviorSubjects for different keys', () => {
      service.getItem('key1').subscribe();
      service.getItem('key2').subscribe();
      expect(service['itemSources'].size).toBe(2);
    });
  });

  // ─── getItemAsValue ───────────────────────────────────────────────────────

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
      localStorage.setItem('obj', JSON.stringify({ a: 2 }));
      expect(service.getItemAsValue<{ a: number }>('obj')).toEqual({ a: 2 });
    });

    it('should return parsed number when value is a JSON number', () => {
      localStorage.setItem('num', '99');
      expect(service.getItemAsValue<number>('num')).toBe(99);
    });

    it('should return raw string when value is not valid JSON', () => {
      localStorage.setItem('raw', 'not-json-!!');
      expect(service.getItemAsValue<string>('raw')).toBe('not-json-!!');
    });

    it('should return stored value and ignore defaultValue when item exists', () => {
      localStorage.setItem('key', '"stored"');
      expect(service.getItemAsValue('key', 'ignored')).toBe('stored');
    });
  });

  // ─── getItemAsString ──────────────────────────────────────────────────────

  describe('getItemAsString', () => {
    it('should return null when key not in storage and no defaultValue', () => {
      expect(service.getItemAsString('missing')).toBeNull();
    });

    it('should return defaultValue when key not in storage', () => {
      expect(service.getItemAsString('missing', 'default')).toBe('default');
    });

    it('should return raw string when key exists', () => {
      localStorage.setItem('strKey', 'hello world');
      expect(service.getItemAsString('strKey')).toBe('hello world');
    });

    it('should return stored value and ignore defaultValue when item exists', () => {
      localStorage.setItem('strKey', 'stored');
      expect(service.getItemAsString('strKey', 'ignored')).toBe('stored');
    });

    it('should return JSON string as raw string (not parsed)', () => {
      const json = JSON.stringify({ key: 'value' });
      localStorage.setItem('jsonStr', json);
      expect(service.getItemAsString('jsonStr')).toBe(json);
    });
  });

  // ─── setItem ──────────────────────────────────────────────────────────────

  describe('setItem', () => {
    it('should store a string value in localStorage as-is', () => {
      service.setItem('strKey', 'hello');
      expect(localStorage.getItem('strKey')).toBe('hello');
    });

    it('should store an object value as JSON string', () => {
      service.setItem('objKey', { a: 1 });
      expect(localStorage.getItem('objKey')).toBe(JSON.stringify({ a: 1 }));
    });

    it('should store a number value as JSON', () => {
      service.setItem('numKey', 42);
      expect(localStorage.getItem('numKey')).toBe('42');
    });

    it('should store boolean false as JSON', () => {
      service.setItem('boolKey', false);
      expect(localStorage.getItem('boolKey')).toBe('false');
    });

    it('should update the tracked BehaviorSubject when key is in itemSources', () => {
      const emissions: any[] = [];
      service.getItem<string>('reactKey').subscribe((v) => emissions.push(v));
      service.setItem('reactKey', 'updated');
      expect(emissions).toContain('updated');
    });

    it('should not throw when key is NOT in itemSources', () => {
      expect(() => service.setItem('newKey', 'value')).not.toThrow();
    });

    it('should not error when localStorage.setItem throws (catch block)', () => {
      spyOn(localStorage, 'setItem').and.throwError(new Error('QuotaExceeded'));
      expect(() => service.setItem('quota', 'large')).not.toThrow();
    });

    it('should call subject.error() when setItem throws and key is tracked', () => {
      let errorReceived = false;
      service.getItem<string>('errKey').subscribe({ error: () => { errorReceived = true; } });
      spyOn(localStorage, 'setItem').and.throwError(new Error('QuotaExceeded'));
      service.setItem('errKey', 'value');
      expect(errorReceived).toBeTrue();
    });
  });

  // ─── removeItem ───────────────────────────────────────────────────────────

  describe('removeItem', () => {
    it('should remove the item from localStorage', () => {
      localStorage.setItem('toRemove', 'val');
      service.removeItem('toRemove');
      expect(localStorage.getItem('toRemove')).toBeNull();
    });

    it('should not throw when key does not exist in localStorage', () => {
      expect(() => service.removeItem('nonExistent')).not.toThrow();
    });

    it('should not throw when key is NOT in itemSources', () => {
      localStorage.setItem('untracked', 'val');
      expect(() => service.removeItem('untracked')).not.toThrow();
    });

    it('should update the BehaviorSubject to null when key is in itemSources', () => {
      localStorage.setItem('removeKey', 'someValue');
      const emissions: any[] = [];
      service.getItem<string>('removeKey').subscribe((v) => emissions.push(v));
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
    it('should remove all items from localStorage', () => {
      localStorage.setItem('k1', 'v1');
      localStorage.setItem('k2', 'v2');
      service.clear();
      expect(localStorage.length).toBe(0);
    });

    it('should clear the itemSources map entirely', () => {
      service.getItem('key1').subscribe();
      service.getItem('key2').subscribe();
      expect(service['itemSources'].size).toBe(2);
      service.clear();
      expect(service['itemSources'].size).toBe(0);
    });

    it('should emit null to active subscribers before completing the subjects', () => {
      const emissions: any[] = [];
      service.getItem('watchedKey').subscribe({ next: (v) => emissions.push(v) });
      service.clear();
      expect(emissions).toContain(null);
    });

    it('should complete (not just error) the active BehaviorSubjects', (done) => {
      service.getItem('completedKey').subscribe({ complete: () => done() });
      service.clear();
    });

    it('should not throw when called on an empty service', () => {
      expect(() => service.clear()).not.toThrow();
    });
  });

  // ─── StorageEvent listener ────────────────────────────────────────────────

  describe('StorageEvent listener (cross-tab updates)', () => {
    it('should update tracked BehaviorSubject when a storage event fires for a tracked key', () => {
      const emissions: string[] = [];
      service.getItem<string>('eventKey').subscribe((v) => { if (v) emissions.push(v); });

      window.dispatchEvent(new StorageEvent('storage', { key: 'eventKey', newValue: 'cross-tab' }));

      expect(emissions).toContain('cross-tab');
    });

    it('should NOT add an entry to itemSources for an untracked key via storage event', () => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'untrackedKey', newValue: 'val' }));
      expect(service['itemSources'].has('untrackedKey')).toBeFalse();
    });

    it('should NOT throw when storage event fires with a null key', () => {
      expect(() => {
        window.dispatchEvent(new StorageEvent('storage', { key: null, newValue: 'val' }));
      }).not.toThrow();
    });

    it('should reflect the new value after storage event in subsequent getItemAsValue calls', () => {
      service.getItem('liveKey').subscribe(); // track the key
      localStorage.setItem('liveKey', '"fromOtherTab"');
      window.dispatchEvent(new StorageEvent('storage', { key: 'liveKey', newValue: '"fromOtherTab"' }));
      expect(service['itemSources'].get('liveKey')?.getValue()).toBe('"fromOtherTab"');
    });
  });

  // ─── isValidJSON (private — tested via public API) ─────────────────────────

  describe('isValidJSON (via getItemAsValue)', () => {
    it('should treat null JSON value as invalid (isValidJSON returns false for "null" JSON)', () => {
      // JSON.parse('null') === null, so isValidJSON returns false → item returned as-is ('null' string)
      localStorage.setItem('nullVal', 'null');
      expect(service.getItemAsValue<string>('nullVal')).toBe('null');
    });

    it('should handle JSON array correctly', () => {
      localStorage.setItem('arr', JSON.stringify([1, 2, 3]));
      expect(service.getItemAsValue<number[]>('arr')).toEqual([1, 2, 3]);
    });

    it('should handle JSON boolean true', () => {
      localStorage.setItem('boolTrue', 'true');
      expect(service.getItemAsValue<boolean>('boolTrue')).toBeTrue();
    });

    it('should handle JSON boolean false', () => {
      localStorage.setItem('boolFalse', 'false');
      expect(service.getItemAsValue<boolean>('boolFalse')).toBeFalse();
    });

    it('should return raw string for malformed JSON', () => {
      localStorage.setItem('bad', '{not: json}');
      expect(service.getItemAsValue<string>('bad')).toBe('{not: json}');
    });
  });
});
