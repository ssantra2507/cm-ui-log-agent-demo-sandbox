import { TestBed } from '@angular/core/testing';
import { SessionStorageService } from './session-storage.service';

describe('SessionStorageService', () => {
  let service: SessionStorageService;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [SessionStorageService] });
    service = TestBed.inject(SessionStorageService);
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  // ─── INITIAL STATE ────────────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });

    it('storage getter should return sessionStorage', () => {
      expect(service['storage']).toBe(sessionStorage);
    });

    it('itemSources map should start empty', () => {
      expect(service['itemSources'].size).toBe(0);
    });
  });

  // ─── setItem ──────────────────────────────────────────────────────────────

  describe('setItem', () => {
    it('should set item of string type in session storage', () => {
      service.setItem<string>('strKey', 'String for testing');
      expect(sessionStorage.getItem('strKey')).toBe('String for testing');
    });

    it('should set item of boolean type in session storage', () => {
      service.setItem<boolean>('boolKey', true);
      expect(sessionStorage.getItem('boolKey')).toBe(JSON.stringify(true));
    });

    it('should set item of number type in session storage', () => {
      service.setItem<number>('numKey', 42);
      expect(sessionStorage.getItem('numKey')).toBe('42');
    });

    it('should set item of object type in session storage', () => {
      const value = { name: 'test', id: 1 };
      service.setItem('objKey', value);
      expect(sessionStorage.getItem('objKey')).toBe(JSON.stringify(value));
    });

    it('should set item of array type in session storage', () => {
      const value = [{ name: 'test1', id: 1 }, { name: 'test2', id: 2 }];
      service.setItem('arrKey', value);
      expect(sessionStorage.getItem('arrKey')).toBe(JSON.stringify(value));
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

    it('should handle QuotaExceededError without throwing (catch block)', () => {
      spyOn(sessionStorage, 'setItem').and.throwError(new Error('QuotaExceeded'));
      expect(() => service.setItem('key', 'large')).not.toThrow();
    });

    it('should error the subject when setItem throws and key is tracked', () => {
      let errorReceived = false;
      service.getItem<string>('errKey').subscribe({ error: () => { errorReceived = true; } });
      spyOn(sessionStorage, 'setItem').and.throwError(new Error('QuotaExceeded'));
      service.setItem('errKey', 'value');
      expect(errorReceived).toBeTrue();
    });
  });

  // ─── getItem ──────────────────────────────────────────────────────────────

  describe('getItem', () => {
    it('should emit null when key is not in storage and no defaultValue', (done) => {
      service.getItem('nullValue').subscribe(result => {
        expect(result).toBeNull();
        done();
      });
    });

    it('should emit defaultValue (string) when key not in storage', (done) => {
      service.getItem('missing', 'fallback').subscribe(v => {
        expect(v).toBe('fallback');
        done();
      });
    });

    it('should emit defaultValue of 0 (falsy) when key not in storage', (done) => {
      service.getItem('missing', 0).subscribe(v => {
        expect(v).toBe(0);
        done();
      });
    });

    it('should emit defaultValue of false when key not in storage', (done) => {
      service.getItem('missing', false).subscribe(v => {
        expect(v).toBeFalse();
        done();
      });
    });

    it('should get item of string type from session storage', (done) => {
      service.setItem<string>('strKey', 'String for testing');
      service.getItem<string>('strKey').subscribe(v => {
        expect(v).toBe('String for testing');
        done();
      });
    });

    it('should get item of boolean type from session storage', (done) => {
      service.setItem<boolean>('boolKey', true);
      service.getItem<boolean>('boolKey').subscribe(v => {
        expect(v).toBe(true);
        done();
      });
    });

    it('should get item of number type from session storage', (done) => {
      service.setItem<number>('numKey', 2);
      service.getItem<number>('numKey').subscribe(v => {
        expect(v).toBe(2);
        done();
      });
    });

    it('should get item of object type from session storage', (done) => {
      const value = { name: 'test', id: 1 };
      service.setItem('objKey', value);
      service.getItem<typeof value>('objKey').subscribe(v => {
        expect(v).toEqual(value);
        done();
      });
    });

    it('should get item of array type from session storage', (done) => {
      const value = [{ name: 'test1', id: 1 }, { name: 'test2', id: 2 }];
      service.setItem('arrKey', value);
      service.getItem<typeof value>('arrKey').subscribe(v => {
        expect(v).toEqual(value);
        done();
      });
    });

    it('should NOT create a second BehaviorSubject when called twice for the same key', () => {
      service.getItem('sharedKey').subscribe();
      const sizeBefore = service['itemSources'].size;
      service.getItem('sharedKey').subscribe();
      expect(service['itemSources'].size).toBe(sizeBefore);
    });

    it('should emit stored value and NOT return defaultValue when item exists', (done) => {
      service.setItem<string>('existKey', 'storedVal');
      service.getItem<string>('existKey', 'ignored').subscribe(v => {
        expect(v).toBe('storedVal');
        done();
      });
    });
  });

  // ─── getItemAsValue ───────────────────────────────────────────────────────

  describe('getItemAsValue', () => {
    it('should return null when key not in storage and no defaultValue', () => {
      expect(service.getItemAsValue('nullValue')).toBeNull();
    });

    it('should return defaultValue when key not in storage', () => {
      expect(service.getItemAsValue('missing', 'fallback')).toBe('fallback');
    });

    it('should return 0 (falsy defaultValue) when key not in storage', () => {
      expect(service.getItemAsValue('missing', 0)).toBe(0);
    });

    it('should return false (falsy defaultValue) when key not in storage', () => {
      expect(service.getItemAsValue('missing', false)).toBeFalse();
    });

    it('should get item of string type from session storage', () => {
      service.setItem<string>('strKey', 'String for testing');
      expect(service.getItemAsValue<string>('strKey')).toBe('String for testing');
    });

    it('should get item of boolean type from session storage', () => {
      service.setItem<boolean>('boolKey', true);
      expect(service.getItemAsValue<boolean>('boolKey')).toBe(true);
    });

    it('should get item of number type from session storage', () => {
      service.setItem<number>('numKey', 2);
      expect(service.getItemAsValue<number>('numKey')).toBe(2);
    });

    it('should get item of object type from session storage', () => {
      const value = { name: 'test', id: 1 };
      service.setItem('objKey', value);
      expect(service.getItemAsValue<typeof value>('objKey')).toEqual(value);
    });

    it('should get item of array type from session storage', () => {
      const value = [{ name: 'test1', id: 1 }, { name: 'test2', id: 2 }];
      service.setItem('arrKey', value);
      expect(service.getItemAsValue<typeof value>('arrKey')).toEqual(value);
    });

    it('should get default value if item is not present in session storage', () => {
      expect(service.getItemAsValue<number>('numType', 2)).toBe(2);
    });

    it('should return stored value and ignore defaultValue when item exists', () => {
      service.setItem<string>('key', 'stored');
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

    it('should return the raw string value when key exists', () => {
      sessionStorage.setItem('strKey', 'hello world');
      expect(service.getItemAsString('strKey')).toBe('hello world');
    });

    it('should return stored value and ignore defaultValue when item exists', () => {
      sessionStorage.setItem('strKey', 'stored');
      expect(service.getItemAsString('strKey', 'ignored')).toBe('stored');
    });

    it('should return JSON string as-is (not parsed)', () => {
      const json = JSON.stringify({ key: 'value' });
      sessionStorage.setItem('jsonStr', json);
      expect(service.getItemAsString('jsonStr')).toBe(json);
    });
  });

  // ─── removeItem ───────────────────────────────────────────────────────────

  describe('removeItem', () => {
    it('should remove the item from sessionStorage', () => {
      sessionStorage.setItem('toRemove', 'val');
      service.removeItem('toRemove');
      expect(sessionStorage.getItem('toRemove')).toBeNull();
    });

    it('should not throw when key does not exist', () => {
      expect(() => service.removeItem('nonExistent')).not.toThrow();
    });

    it('should not throw when key is not in itemSources', () => {
      sessionStorage.setItem('untracked', 'val');
      expect(() => service.removeItem('untracked')).not.toThrow();
    });

    it('should emit null to the BehaviorSubject when key is in itemSources', () => {
      sessionStorage.setItem('removeKey', 'someValue');
      const emissions: any[] = [];
      service.getItem<string>('removeKey').subscribe(v => emissions.push(v));
      service.removeItem('removeKey');
      expect(emissions[emissions.length - 1]).toBeNull();
    });

    it('should delete the BehaviorSubject entry from itemSources', () => {
      service.getItem('deleteKey').subscribe();
      expect(service['itemSources'].has('deleteKey')).toBeTrue();
      service.removeItem('deleteKey');
      expect(service['itemSources'].has('deleteKey')).toBeFalse();
    });
  });

  // ─── clear ────────────────────────────────────────────────────────────────

  describe('clear', () => {
    it('should remove all items from sessionStorage', () => {
      sessionStorage.setItem('k1', 'v1');
      sessionStorage.setItem('k2', 'v2');
      service.clear();
      expect(sessionStorage.length).toBe(0);
    });

    it('should clear the itemSources map entirely', () => {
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

    it('should complete active BehaviorSubjects', (done) => {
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
      service.getItem<string>('eventKey').subscribe(v => { if (v) emissions.push(v); });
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
  });

  // ─── isValidJSON (via getItemAsValue) ─────────────────────────────────────

  describe('isValidJSON (tested via getItemAsValue)', () => {
    it('should treat JSON "null" as invalid (returns raw string "null")', () => {
      sessionStorage.setItem('nullVal', 'null');
      expect(service.getItemAsValue<string>('nullVal')).toBe('null');
    });

    it('should parse JSON arrays correctly', () => {
      sessionStorage.setItem('arr', JSON.stringify([1, 2, 3]));
      expect(service.getItemAsValue<number[]>('arr')).toEqual([1, 2, 3]);
    });

    it('should parse JSON boolean true', () => {
      sessionStorage.setItem('boolTrue', 'true');
      expect(service.getItemAsValue<boolean>('boolTrue')).toBeTrue();
    });

    it('should return raw string for malformed JSON', () => {
      sessionStorage.setItem('bad', '{not: json}');
      expect(service.getItemAsValue<string>('bad')).toBe('{not: json}');
    });
  });
});
