import { TestBed } from '@angular/core/testing';
import { SessionStorageService } from './session-storage.service';

describe('SessionStorageService', () => {
  let service: SessionStorageService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers:[SessionStorageService]
    });
    service = TestBed.inject(SessionStorageService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('setItem', () => {
    it('should set item of string type in session storage', () => {
      const key = 'stringType';
      const value = 'String for testing';
      service.setItem<string>(key, value);
      expect(sessionStorage.getItem(key)).toBe(value);
      service.removeItem(key);
    });

    // it('should set item of boolean in session storage', () => {
    //   const key = 'booleanType';
    //   const value = true;
    //   service.setItem<boolean>(key, value);
    //   expect(sessionStorage.getItem(key)).toBe(JSON.stringify(value));
    //   service.removeItem(key);
    // });

    // it('should set item of number type in session storage', () => {
    //   const key = 'numberType';
    //   const value = 2;
    //   service.setItem<number>(key, value);
    //   expect(sessionStorage.getItem(key)).toBe(JSON.stringify(value));
    //   service.removeItem(key);
    // });

    // it('should set item of object type in session storage', () => {
    //   const key = 'booleanType';
    //   type objectType = { name: string; id: number };
    //   const value: objectType = { name: 'test', id: 1 };
    //   service.setItem<objectType>(key, value);
    //   expect(sessionStorage.getItem(key)).toBe(JSON.stringify(value));
    //   service.removeItem(key);
    // });

    // it('should set item of array type in session storage', () => {
    //   const key = 'arrayType';
    //   type objectType = { name: string; id: number };
    //   const value: objectType[] = [
    //     { name: 'test1', id: 1 },
    //     { name: 'test2', id: 2 },
    //   ];
    //   service.setItem<objectType[]>(key, value);
    //   expect(sessionStorage.getItem(key)).toBe(JSON.stringify(value));
    //   service.removeItem(key);
    // });
  });

  describe('getItem', () => {
    it('should get null for invalid key from session storage', (done) => {
      const key = 'nullValue';
      service.getItem<string>(key).subscribe((result) => {
        expect(result).toBe(null);
        done();
      });
    });

    it('should get item of string type from session storage', () => {
      const key = 'stringType';
      const value = 'String for testing';
      service.setItem<string>(key, value);
      expectAsync(service.getItem<string>(key).toPromise()).toBeResolvedTo(value);
      service.removeItem(key);
    });

    it('should get item of boolean type from session storage', () => {
      const key = 'booleanType';
      const value = true;
      service.setItem<boolean>(key, value);
      expectAsync(service.getItem<boolean>(key).toPromise()).toBeResolvedTo(value);
      service.removeItem(key);
    });

    it('should get item of number type from session storage', () => {
      const key = 'numberType';
      const value = 2;
      service.setItem<number>(key, value);
      expectAsync(service.getItem<number>(key).toPromise()).toBeResolvedTo(value);
      service.removeItem(key);
    });

    it('should get item of object type from session storage', () => {
      const key = 'booleanType';
      type objectType = { name: string; id: number };
      const value: objectType = { name: 'test', id: 1 };
      service.setItem<objectType>(key, value);
      expectAsync(service.getItem<objectType>(key).toPromise()).toBeResolvedTo(value);
      service.removeItem(key);
    });

    it('should get item of array type from session storage', () => {
      const key = 'arrayType';
      type objectType = { name: string; id: number };
      const value: objectType[] = [
        { name: 'test1', id: 1 },
        { name: 'test2', id: 2 },
      ];
      service.setItem<objectType[]>(key, value);
      expectAsync(service.getItem<objectType[]>(key).toPromise()).toBeResolvedTo(value);
      service.removeItem(key);
    });

    it('should get defaultvalue if item not present in session storage', () => {
      const key = 'numberType';
      const defaultValue = 2;

      expectAsync(service.getItem<number>(key, defaultValue).toPromise()).toBeResolvedTo(defaultValue);

      service.removeItem(key);
    });
  });

  describe('getItemAsValue', () => {
    it('should get null for invalid key from session storage', () => {
      const key = 'nullValue';
      expect(service.getItemAsValue<string>(key)).toBe(null);
      service.removeItem(key);
    });

    it('should get item of string type from session storage', () => {
      const key = 'stringType';
      const value = 'String for testing';
      service.setItem<string>(key, value);
      expect(service.getItemAsValue<string>(key)).toBe(value);
      service.removeItem(key);
    });

    it('should get item of boolean type from session storage', () => {
      const key = 'booleanType';
      const value = true;
      service.setItem<boolean>(key, value);
      expect(service.getItemAsValue<boolean>(key)).toBe(value);
      service.removeItem(key);
    });

    it('should get item of number type from session storage', () => {
      const key = 'numberType';
      const value = 2;
      service.setItem<number>(key, value);
      expect(service.getItemAsValue<number>(key)).toBe(value);
      service.removeItem(key);
    });

    it('should get item of object type from session storage', () => {
      const key = 'booleanType';
      type objectType = { name: string; id: number };
      const value: objectType = { name: 'test', id: 1 };
      service.setItem<objectType>(key, value);
      expect(service.getItemAsValue<objectType>(key)).toEqual(value);
      service.removeItem(key);
    });

    it('should get item of array type from session storage', () => {
      const key = 'arrayType';
      type objectType = { name: string; id: number };
      const value: objectType[] = [
        { name: 'test1', id: 1 },
        { name: 'test2', id: 2 },
      ];
      service.setItem<objectType[]>(key, value);
      expect(service.getItemAsValue<objectType[]>(key)).toEqual(value);
      service.removeItem(key);
    });

    it('should get default value if item is not present in session storage', () => {
      const key = 'numberType';
      const defaultValue = 2;

      expect(service.getItemAsValue<number>(key, defaultValue)).toBe(defaultValue);

      service.removeItem(key);
    });
  });
});
