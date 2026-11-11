import { TestBed } from '@angular/core/testing';
import { HttpRequest, HttpHandler } from '@angular/common/http';
import { of } from 'rxjs';

import { TokenInterceptorService } from './token-interceptor.service';
import { EnvironmentService } from './environment.service';

// ─── helpers ──────────────────────────────────────────────────────────────────

const API_URL = 'https://api.example.com';

function makeRequest(url: string): HttpRequest<unknown> {
  return new HttpRequest('GET', url);
}

function makeNext(): jasmine.SpyObj<HttpHandler> {
  const spy = jasmine.createSpyObj<HttpHandler>('HttpHandler', ['handle']);
  spy.handle.and.callFake((req) => of(req) as any);
  return spy;
}

// ─── describe ─────────────────────────────────────────────────────────────────

describe('TokenInterceptorService', () => {
  let service: TokenInterceptorService;
  let envService: any;

  beforeEach(() => {
    envService = {
      Config: {
        ApiUrl: API_URL,
        ApiToken: 'test-bearer-token',
        LockingApiToken: '',
      },
    };

    TestBed.configureTestingModule({
      providers: [
        TokenInterceptorService,
        { provide: EnvironmentService, useValue: envService },
      ],
    });

    service = TestBed.inject(TokenInterceptorService);
  });

  // ─── INITIAL STATE ────────────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });
  });

  // ─── intercept — URL does NOT start with ApiUrl ───────────────────────────

  describe('intercept — URL does NOT start with ApiUrl', () => {
    it('should NOT add an Authorization header', () => {
      const next = makeNext();
      const req = makeRequest('https://other-server.com/api/data');
      service.intercept(req, next);
      const captured = next.handle.calls.mostRecent().args[0] as HttpRequest<unknown>;
      expect(captured.headers.get('Authorization')).toBeNull();
    });

    it('should call next.handle with the original request', () => {
      const next = makeNext();
      const req = makeRequest('https://other-server.com/resource');
      service.intercept(req, next);
      expect(next.handle).toHaveBeenCalledWith(req);
    });

    it('should not modify a URL that contains ApiUrl but does not start with it', () => {
      const next = makeNext();
      const req = makeRequest(`https://prefix.com/${API_URL}/endpoint`);
      service.intercept(req, next);
      const captured = next.handle.calls.mostRecent().args[0] as HttpRequest<unknown>;
      expect(captured.headers.get('Authorization')).toBeNull();
    });
  });

  // ─── intercept — URL starts with ApiUrl, ApiToken present ────────────────

  describe('intercept — URL starts with ApiUrl, ApiToken present', () => {
    it('should add Authorization: Bearer <ApiToken>', () => {
      const next = makeNext();
      const req = makeRequest(`${API_URL}/patients`);
      service.intercept(req, next);
      const captured = next.handle.calls.mostRecent().args[0] as HttpRequest<unknown>;
      expect(captured.headers.get('Authorization')).toBe('Bearer test-bearer-token');
    });

    it('should NOT swap to LockingApiToken when ApiToken is present', () => {
      envService.Config.ApiToken = 'api-token';
      envService.Config.LockingApiToken = 'lock-token';
      const next = makeNext();
      const req = makeRequest(`${API_URL}/api/UnlockFunction/1`);
      service.intercept(req, next);
      const captured = next.handle.calls.mostRecent().args[0] as HttpRequest<unknown>;
      expect(captured.headers.get('Authorization')).toBe('Bearer api-token');
    });

    it('should call next.handle after cloning the request', () => {
      const next = makeNext();
      const req = makeRequest(`${API_URL}/resource`);
      service.intercept(req, next);
      expect(next.handle).toHaveBeenCalledTimes(1);
    });

    it('should preserve other existing headers', () => {
      const next = makeNext();
      const reqWithHeader = makeRequest(`${API_URL}/resource`).clone({
        headers: makeRequest(`${API_URL}/resource`).headers.set('X-Custom', 'custom-value'),
      });
      service.intercept(reqWithHeader, next);
      const captured = next.handle.calls.mostRecent().args[0] as HttpRequest<unknown>;
      expect(captured.headers.get('X-Custom')).toBe('custom-value');
      expect(captured.headers.get('Authorization')).toBe('Bearer test-bearer-token');
    });
  });

  // ─── intercept — withCredentials for the remembered-device cookie ─────────

  describe('intercept — withCredentials for remembered-device endpoints', () => {
    ['Login', 'CompleteMfaLogin'].forEach((endpoint) => {
      it(`should set withCredentials for an ApiUrl request to /api/Auth/${endpoint}`, () => {
        const next = makeNext();
        service.intercept(makeRequest(`${API_URL}/api/Auth/${endpoint}`), next);
        const captured = next.handle.calls.mostRecent().args[0] as HttpRequest<unknown>;
        expect(captured.withCredentials).toBeTrue();
      });
    });

    it('should set withCredentials for an ApiUrl request to /api/EUM/ValidateEUMUser (login binding cookie)', () => {
      const next = makeNext();
      service.intercept(makeRequest(`${API_URL}/api/EUM/ValidateEUMUser`), next);
      const captured = next.handle.calls.mostRecent().args[0] as HttpRequest<unknown>;
      expect(captured.withCredentials).toBeTrue();
    });

    it('should set withCredentials for /api/EUM/EumSignOut (symplr-session-id cookie)', () => {
      const next = makeNext();
      service.intercept(makeRequest(`${API_URL}/api/EUM/EumSignOut?baseUrl=https://ui/%23/login`), next);
      const captured = next.handle.calls.mostRecent().args[0] as HttpRequest<unknown>;
      expect(captured.withCredentials).toBeTrue();
    });

    it('should NOT set withCredentials for other /api/EUM/ endpoints', () => {
      const next = makeNext();
      service.intercept(makeRequest(`${API_URL}/api/EUM/SomethingElse`), next);
      const captured = next.handle.calls.mostRecent().args[0] as HttpRequest<unknown>;
      expect(captured.withCredentials).toBeFalse();
    });

    it('should NOT set withCredentials for other /api/Auth/ endpoints', () => {
      const next = makeNext();
      service.intercept(makeRequest(`${API_URL}/api/Auth/ChangePassword`), next);
      const captured = next.handle.calls.mostRecent().args[0] as HttpRequest<unknown>;
      expect(captured.withCredentials).toBeFalse();
    });

    it('should NOT set withCredentials for other ApiUrl requests', () => {
      const next = makeNext();
      service.intercept(makeRequest(`${API_URL}/api/Patients/1`), next);
      const captured = next.handle.calls.mostRecent().args[0] as HttpRequest<unknown>;
      expect(captured.withCredentials).toBeFalse();
    });

    it('should NOT set withCredentials for a request outside ApiUrl even if it contains /api/Auth/', () => {
      const next = makeNext();
      service.intercept(makeRequest('https://other-server.com/api/Auth/Login'), next);
      const captured = next.handle.calls.mostRecent().args[0] as HttpRequest<unknown>;
      expect(captured.withCredentials).toBeFalse();
    });

    it('should still add the Authorization header on /api/Auth/ calls', () => {
      const next = makeNext();
      service.intercept(makeRequest(`${API_URL}/api/Auth/CompleteMfaLogin`), next);
      const captured = next.handle.calls.mostRecent().args[0] as HttpRequest<unknown>;
      expect(captured.headers.get('Authorization')).toBe('Bearer test-bearer-token');
    });
  });

  // ─── intercept — locking token swap ──────────────────────────────────────

  describe('intercept — locking token swap (!ApiToken && LockingApiToken)', () => {
    beforeEach(() => {
      envService.Config.ApiToken = '';
      envService.Config.LockingApiToken = 'lock-token-123';
    });

    it('should use LockingApiToken when URL contains "UnlockFunction" at index > 0', () => {
      const next = makeNext();
      const req = makeRequest(`${API_URL}/api/UnlockFunction/456`);
      service.intercept(req, next);
      const captured = next.handle.calls.mostRecent().args[0] as HttpRequest<unknown>;
      expect(captured.headers.get('Authorization')).toBe('Bearer lock-token-123');
    });

    it('should use LockingApiToken for a standard URL (indexOf("AddAccessLog") is -1 which is truthy)', () => {
      // The source code has `|| request.url.indexOf('AddAccessLog')` without > 0 comparison.
      // -1 is truthy in JavaScript, so this branch fires for ANY URL when !ApiToken && LockingApiToken.
      const next = makeNext();
      const req = makeRequest(`${API_URL}/api/patients`);
      service.intercept(req, next);
      const captured = next.handle.calls.mostRecent().args[0] as HttpRequest<unknown>;
      expect(captured.headers.get('Authorization')).toBe('Bearer lock-token-123');
    });

    it('should use LockingApiToken when URL explicitly contains "AddAccessLog"', () => {
      const next = makeNext();
      const req = makeRequest(`${API_URL}/api/AddAccessLog`);
      service.intercept(req, next);
      const captured = next.handle.calls.mostRecent().args[0] as HttpRequest<unknown>;
      expect(captured.headers.get('Authorization')).toBe('Bearer lock-token-123');
    });
  });

  // ─── intercept — locking swap skipped when LockingApiToken absent ─────────

  describe('intercept — locking swap skipped when LockingApiToken is absent', () => {
    it('should not swap when LockingApiToken is empty string', () => {
      envService.Config.ApiToken = '';
      envService.Config.LockingApiToken = '';
      const next = makeNext();
      const req = makeRequest(`${API_URL}/api/UnlockFunction/1`);
      service.intercept(req, next);
      const captured = next.handle.calls.mostRecent().args[0] as HttpRequest<unknown>;
      // Authorization header is set to "Bearer " (empty token) — NOT swapped to locking
      expect(captured.headers.get('Authorization')).toBe('Bearer ');
    });

    it('should not swap when LockingApiToken is null', () => {
      envService.Config.ApiToken = '';
      envService.Config.LockingApiToken = null;
      const next = makeNext();
      const req = makeRequest(`${API_URL}/api/UnlockFunction/1`);
      service.intercept(req, next);
      const captured = next.handle.calls.mostRecent().args[0] as HttpRequest<unknown>;
      expect(captured.headers.get('Authorization')).toBe('Bearer ');
    });
  });

  // ─── intercept — Config null / undefined guards ───────────────────────────

  describe('intercept — Config is null or ApiUrl is undefined', () => {
    it('should NOT add Authorization when Config is null', () => {
      envService.Config = null;
      const next = makeNext();
      const req = makeRequest(`${API_URL}/endpoint`);
      service.intercept(req, next);
      const captured = next.handle.calls.mostRecent().args[0] as HttpRequest<unknown>;
      expect(captured.headers.get('Authorization')).toBeNull();
    });

    it('should NOT throw when Config is null', () => {
      envService.Config = null;
      const next = makeNext();
      expect(() => service.intercept(makeRequest(`${API_URL}/endpoint`), next)).not.toThrow();
    });

    it('should NOT add Authorization when Config.ApiUrl is undefined', () => {
      envService.Config.ApiUrl = undefined;
      const next = makeNext();
      const req = makeRequest(`${API_URL}/endpoint`);
      service.intercept(req, next);
      const captured = next.handle.calls.mostRecent().args[0] as HttpRequest<unknown>;
      expect(captured.headers.get('Authorization')).toBeNull();
    });

    it('should add Authorization for ALL URLs when ApiUrl is empty string (indexOf("") === 0 always)', () => {
      envService.Config.ApiUrl = '';
      envService.Config.ApiToken = 'token123';
      const next = makeNext();
      const req = makeRequest('https://any-server.com/endpoint');
      service.intercept(req, next);
      const captured = next.handle.calls.mostRecent().args[0] as HttpRequest<unknown>;
      expect(captured.headers.get('Authorization')).toBe('Bearer token123');
    });
  });

  // ─── intercept — next.handle always called ────────────────────────────────

  describe('intercept — next.handle is always called', () => {
    it('should call next.handle once when URL matches ApiUrl', () => {
      const next = makeNext();
      service.intercept(makeRequest(`${API_URL}/resource`), next);
      expect(next.handle).toHaveBeenCalledTimes(1);
    });

    it('should call next.handle once when URL does not match ApiUrl', () => {
      const next = makeNext();
      service.intercept(makeRequest('https://external.com/resource'), next);
      expect(next.handle).toHaveBeenCalledTimes(1);
    });

    it('should return the Observable from next.handle', () => {
      const next = makeNext();
      const result = service.intercept(makeRequest(`${API_URL}/resource`), next);
      expect(result).toBeTruthy();
    });
  });
});