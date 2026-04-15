import { fakeAsync, flushMicrotasks, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';

import { EnvironmentService } from './environment.service';
import { SessionStorageService } from './session-storage.service';

// ─── Shared mock factory ──────────────────────────────────────────────────────

function makeSessionMock() {
  return {
    getItemAsValue: jasmine.createSpy('getItemAsValue').and.returnValue(null),
    setItem: jasmine.createSpy('setItem'),
  };
}

// ─── Main describe ────────────────────────────────────────────────────────────

describe('EnvironmentService', () => {
  let service: EnvironmentService;
  let httpMock: HttpTestingController;
  let sessionMock: ReturnType<typeof makeSessionMock>;

  beforeEach(() => {
    sessionMock = makeSessionMock();

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        EnvironmentService,
        { provide: SessionStorageService, useValue: sessionMock },
      ],
    });

    service = TestBed.inject(EnvironmentService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  // ─── INITIAL STATE ──────────────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });

    it('Config should expose the initial backEndConfiguration', () => {
      const cfg = service.Config;
      expect(cfg.ApiToken).toBe('');
      expect(cfg.ApiUrl).toBe('');
      expect(cfg.AppVersion).toBe('');
      expect(cfg.Production).toBeFalse();
      expect(cfg.DBServerName).toBe('');
      expect(cfg.DBServerNameSpace).toBe('');
    });

    it('apiUrl should be undefined when window._distEnv is not set', () => {
      // In the test environment _distEnv is not present, so optional-chaining returns undefined
      expect(service['apiUrl']).toBeUndefined();
    });
  });

  // ─── GETTERS ───────────────────────────────────────────────────────────────

  describe('GETTERS', () => {
    beforeEach(() => {
      service['apiUrl'] = 'http://testserver';
    });

    it('Config getter returns backEndConfiguration reference', () => {
      expect(service.Config).toBe(service['backEndConfiguration']);
    });

    it('ConfigURL builds correct URL', () => {
      expect(service.ConfigURL).toBe('http://testserver/api/Core/getEnv/');
    });

    it('DocViewerURL builds correct URL', () => {
      expect(service.DocViewerURL).toBe('http://testserver/docviewer');
    });

    it('HubURL builds correct URL', () => {
      expect(service.HubURL).toBe('http://testserver/notification');
    });

    it('PurgeLockURL builds correct URL', () => {
      expect(service.PurgeLockURL).toBe('http://testserver/api/Core/PurgeLock');
    });

    it('all URL getters prefix with apiUrl', () => {
      service['apiUrl'] = 'https://other';
      expect(service.ConfigURL).toContain('https://other');
      expect(service.DocViewerURL).toContain('https://other');
      expect(service.HubURL).toContain('https://other');
      expect(service.PurgeLockURL).toContain('https://other');
    });
  });

  // ─── buildEnvironmentConfiguration — cache HIT ─────────────────────────────

  describe('buildEnvironmentConfiguration — session cache hit', () => {
    const cachedConfig = {
      ApiToken: 'cachedToken',
      ApiUrl: 'http://cached',
      AppVersion: '1.0.0',
      Production: true,
      DBServerName: 'CachedServer',
      DBServerNameSpace: 'CachedNS',
      SpellCheckVersion: '2',
      DictLookupMaxToReturn: 20,
      DictLookupDefaultPageSize: 10,
      UserAuthApi: 'http://cached-auth',
    };

    beforeEach(() => {
      sessionMock.getItemAsValue.and.returnValue(cachedConfig);
    });

    it('should resolve the promise without making an HTTP call', async () => {
      await service.buildEnvironmentConfiguration();
      httpMock.expectNone(() => true);
    });

    it('should set backEndConfiguration from the cached value', async () => {
      await service.buildEnvironmentConfiguration();
      expect(service.Config).toEqual(cachedConfig as any);
    });

    it('should NOT save anything to session storage', async () => {
      await service.buildEnvironmentConfiguration();
      expect(sessionMock.setItem).not.toHaveBeenCalled();
    });

    it('should call getItemAsValue with key EnvConfig', async () => {
      await service.buildEnvironmentConfiguration();
      expect(sessionMock.getItemAsValue).toHaveBeenCalledWith('EnvConfig');
    });
  });

  // ─── buildEnvironmentConfiguration — cache MISS, HTTP success ──────────────

  describe('buildEnvironmentConfiguration — cache miss, HTTP success', () => {
    const apiResponse = {
      DBServerName: 'ProdServer',
      DBServerNameSpace: 'ProdNS',
      SpellCheckVersion: '3',
      DictLookupMaxToReturn: 50,
      DictLookupDefaultPageSize: 25,
      UserAuthApi: 'http://auth',
    };

    beforeEach(() => {
      sessionMock.getItemAsValue.and.returnValue(null);
      service['apiUrl'] = 'http://testserver';
    });

    it('should make a GET request to ConfigURL', fakeAsync(() => {
      service.buildEnvironmentConfiguration();
      const req = httpMock.expectOne(service.ConfigURL);
      expect(req.request.method).toBe('GET');
      req.flush(apiResponse);
      flushMicrotasks();
    }));

    it('should populate backEndConfiguration from the HTTP response', async () => {
      const promise = service.buildEnvironmentConfiguration();
      httpMock.expectOne(service.ConfigURL).flush(apiResponse);
      await promise;

      expect(service.Config.DBServerName).toBe('ProdServer');
      expect(service.Config.DBServerNameSpace).toBe('ProdNS');
      expect(service.Config.UserAuthApi).toBe('http://auth');
    });

    it('should set ApiToken to empty string', async () => {
      const promise = service.buildEnvironmentConfiguration();
      httpMock.expectOne(service.ConfigURL).flush(apiResponse);
      await promise;

      expect(service.Config.ApiToken).toBe('');
    });

    it('should set ApiUrl to the current apiUrl', async () => {
      const promise = service.buildEnvironmentConfiguration();
      httpMock.expectOne(service.ConfigURL).flush(apiResponse);
      await promise;

      expect(service.Config.ApiUrl).toBe('http://testserver');
    });

    it('should set AppVersion from package.json (non-empty)', async () => {
      const promise = service.buildEnvironmentConfiguration();
      httpMock.expectOne(service.ConfigURL).flush(apiResponse);
      await promise;

      expect(service.Config.AppVersion).toBeTruthy();
    });

    it('should save built config to session storage under key EnvConfig', async () => {
      const promise = service.buildEnvironmentConfiguration();
      httpMock.expectOne(service.ConfigURL).flush(apiResponse);
      await promise;

      expect(sessionMock.setItem).toHaveBeenCalledWith('EnvConfig', jasmine.objectContaining({
        DBServerName: 'ProdServer',
        ApiUrl: 'http://testserver',
        ApiToken: '',
      }));
    });

    it('should resolve the promise after HTTP response is processed', async () => {
      const promise = service.buildEnvironmentConfiguration();
      httpMock.expectOne(service.ConfigURL).flush(apiResponse);
      await expectAsync(promise).toBeResolved();
    });
  });

  // ─── buildEnvironmentConfiguration — cache MISS, HTTP error ────────────────

  describe('buildEnvironmentConfiguration — cache miss, HTTP error', () => {
    beforeEach(() => {
      sessionMock.getItemAsValue.and.returnValue(null);
      service['apiUrl'] = 'http://testserver';
      spyOn(window, 'alert');
    });

    it('should call window.alert with a message containing ConfigURL', fakeAsync(() => {
      service.buildEnvironmentConfiguration();
      httpMock.expectOne(service.ConfigURL).flush('Server Error', { status: 500, statusText: 'Server Error' });
      // The service's .catch() returns Promise.reject(err) — Zone.js throws this as an
      // unhandled rejection when flushMicrotasks() drains the queue. Catch it so the
      // assertion can still run (alert was already called before the rejection propagates).
      try { flushMicrotasks(); } catch { /* expected unhandled rejection from service */ }

      expect(window.alert).toHaveBeenCalledWith(jasmine.stringContaining(service.ConfigURL));
    }));

    it('should NOT save anything to session storage on HTTP failure', fakeAsync(() => {
      service.buildEnvironmentConfiguration();
      httpMock.expectOne(service.ConfigURL).flush('Error', { status: 500, statusText: 'Error' });
      try { flushMicrotasks(); } catch { /* expected unhandled rejection from service */ }

      expect(sessionMock.setItem).not.toHaveBeenCalled();
    }));

    it('should NOT update backEndConfiguration on HTTP failure', fakeAsync(() => {
      const originalConfig = { ...service.Config };
      service.buildEnvironmentConfiguration();
      httpMock.expectOne(service.ConfigURL).flush('Error', { status: 404, statusText: 'Not Found' });
      try { flushMicrotasks(); } catch { /* expected unhandled rejection from service */ }

      expect(service.Config.DBServerName).toBe(originalConfig.DBServerName);
    }));
  });

  // ─── ApiToken setter ────────────────────────────────────────────────────────

  describe('ApiToken setter', () => {
    it('should set ApiToken on backEndConfiguration', () => {
      service.ApiToken = 'new-token';
      expect(service.Config.ApiToken).toBe('new-token');
    });

    it('should set LockingApiToken when token is truthy', () => {
      service.ApiToken = 'lock-token';
      expect(service.Config.LockingApiToken).toBe('lock-token');
    });

    it('should NOT overwrite LockingApiToken when token is empty string', () => {
      service['backEndConfiguration'].LockingApiToken = 'existing-lock';
      service.ApiToken = '';
      expect(service.Config.LockingApiToken).toBe('existing-lock');
    });

    it('should set ApiToken to empty string and skip LockingApiToken when token is empty', () => {
      service.ApiToken = '';
      expect(service.Config.ApiToken).toBe('');
    });

    it('should call sessionStorage.setItem with EnvConfig on truthy token', () => {
      service.ApiToken = 'save-me';
      expect(sessionMock.setItem).toHaveBeenCalledWith('EnvConfig', service.Config);
    });

    it('should call sessionStorage.setItem with EnvConfig on falsy token', () => {
      service.ApiToken = '';
      expect(sessionMock.setItem).toHaveBeenCalledWith('EnvConfig', service.Config);
    });

    it('should include updated ApiToken in the value saved to session storage', () => {
      service.ApiToken = 'persisted-token';
      const savedArg = sessionMock.setItem.calls.mostRecent().args[1] as any;
      expect(savedArg.ApiToken).toBe('persisted-token');
    });

    it('should include updated LockingApiToken in the value saved to session storage', () => {
      service.ApiToken = 'lock-123';
      const savedArg = sessionMock.setItem.calls.mostRecent().args[1] as any;
      expect(savedArg.LockingApiToken).toBe('lock-123');
    });
  });
});

// ─── Separate describe for _distEnv constructor branch ───────────────────────

describe('EnvironmentService — constructor with window._distEnv', () => {
  let service: EnvironmentService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    (window as any)['_distEnv'] = { apiUrl: 'http://from-dist-env' };

    const sessionMock = makeSessionMock();

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        EnvironmentService,
        { provide: SessionStorageService, useValue: sessionMock },
      ],
    });

    service = TestBed.inject(EnvironmentService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    delete (window as any)['_distEnv'];
    httpMock.verify();
  });

  it('should read apiUrl from window._distEnv', () => {
    expect(service['apiUrl']).toBe('http://from-dist-env');
  });

  it('should include the _distEnv apiUrl in ConfigURL', () => {
    expect(service.ConfigURL).toBe('http://from-dist-env/api/Core/getEnv/');
  });

  it('should include the _distEnv apiUrl in DocViewerURL', () => {
    expect(service.DocViewerURL).toBe('http://from-dist-env/docviewer');
  });

  it('should include the _distEnv apiUrl in HubURL', () => {
    expect(service.HubURL).toBe('http://from-dist-env/notification');
  });

  it('should include the _distEnv apiUrl in PurgeLockURL', () => {
    expect(service.PurgeLockURL).toBe('http://from-dist-env/api/Core/PurgeLock');
  });
});