import { AuthenticationGuard } from './authentication.guard';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot } from '@angular/router';
import { AuthenticationService } from 'src/cm-services/public-api';

describe('AuthenticationGuard', () => {
  let guard: AuthenticationGuard;
  let routerSpy: jasmine.SpyObj<Router>;
  let authServiceSpy: jasmine.SpyObj<AuthenticationService>;
  let next: ActivatedRouteSnapshot;

  function makeState(url: string): RouterStateSnapshot {
    return { url } as RouterStateSnapshot;
  }

  beforeEach(() => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    authServiceSpy = jasmine.createSpyObj('AuthenticationService', [
      'isAuthenticated',
      'isGuestUser',
      'getUser',
      'authenticateWithCurrentUser',
      'loginAsGuest',
      'loginAsSSOUser',
    ]);
    next = {} as ActivatedRouteSnapshot;
    guard = new AuthenticationGuard(routerSpy, authServiceSpy);
  });

  it('should be created', () => {
    expect(guard).toBeTruthy();
  });

  it('should have login property set to /login', () => {
    expect(guard.login).toBe('/login');
  });

  // ---- AUTHENTICATED USER ----

  describe('when user is authenticated', () => {
    beforeEach(() => {
      authServiceSpy.isAuthenticated.and.returnValue(true);
    });

    it('should return true for a normal route', () => {
      authServiceSpy.isGuestUser.and.returnValue(false);
      const result = guard.canActivate(next, makeState('/some-page'));
      expect(result).toBeTrue();
    });

    it('should return false when navigating to /home as a guest user', () => {
      authServiceSpy.isGuestUser.and.returnValue(true);
      const result = guard.canActivate(next, makeState('/home'));
      expect(result).toBeFalse();
    });

    it('should return true when navigating to /home as a non-guest user', () => {
      authServiceSpy.isGuestUser.and.returnValue(false);
      const result = guard.canActivate(next, makeState('/home'));
      expect(result).toBeTrue();
    });

    it('should navigate to /focus and return false when url starts with /focus/ and user code is not FOCUSRDE', () => {
      authServiceSpy.getUser.and.returnValue({ Code: 'SOMEUSER' } as any);
      const result = guard.canActivate(next, makeState('/focus/some-study'));
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/focus']);
      expect(result).toBeFalse();
    });

    it('should return true when url starts with /focus/ and user code is FOCUSRDE', () => {
      authServiceSpy.getUser.and.returnValue({ Code: 'FOCUSRDE' } as any);
      authServiceSpy.isGuestUser.and.returnValue(false);
      const result = guard.canActivate(next, makeState('/focus/some-study'));
      expect(routerSpy.navigate).not.toHaveBeenCalled();
      expect(result).toBeTrue();
    });

    it('should handle /Focus/ case insensitive url with non-FOCUSRDE user', () => {
      authServiceSpy.getUser.and.returnValue({ Code: 'OTHER' } as any);
      const result = guard.canActivate(next, makeState('/Focus/Study'));
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/focus']);
      expect(result).toBeFalse();
    });

    it('should not enter focus block when url is exactly /focus (no trailing slash)', () => {
      authServiceSpy.isGuestUser.and.returnValue(false);
      const result = guard.canActivate(next, makeState('/focus'));
      expect(routerSpy.navigate).not.toHaveBeenCalled();
      expect(result).toBeTrue();
    });
  });

  // ---- NOT AUTHENTICATED, getUser returns a user with Code !== FOCUSRDE ----

  describe('when user is not authenticated and getUser returns a non-FOCUSRDE user', () => {
    beforeEach(() => {
      authServiceSpy.isAuthenticated.and.returnValue(false);
      authServiceSpy.getUser.and.returnValue({ Code: 'NORMALUSER' } as any);
    });

    it('should navigate to state.url and return true when url contains /document-viewer', () => {
      authServiceSpy.authenticateWithCurrentUser.and.returnValue(null);
      const state = makeState('/some/document-viewer/path');
      const result = guard.canActivate(next, state);
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/some/document-viewer/path']);
      expect(result).toBeTrue();
    });

    it('should navigate to state.url and return true when url contains /pdf-viewer', () => {
      authServiceSpy.authenticateWithCurrentUser.and.returnValue(null);
      const state = makeState('/some/pdf-viewer/path');
      const result = guard.canActivate(next, state);
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/some/pdf-viewer/path']);
      expect(result).toBeTrue();
    });

    it('should navigate to route and return true when authenticateWithCurrentUser returns a route', () => {
      authServiceSpy.authenticateWithCurrentUser.and.returnValue('/home');
      const result = guard.canActivate(next, makeState('/some-page'));
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/home']);
      expect(result).toBeTrue();
    });

    it('should return true when authenticateWithCurrentUser returns null but isAuthenticated becomes true after', () => {
      authServiceSpy.authenticateWithCurrentUser.and.returnValue(null);
      // First call returns false (enters else branch), second call returns true (line 64)
      authServiceSpy.isAuthenticated.and.returnValues(false, true);
      authServiceSpy.getUser.and.returnValue({ Code: 'NORMALUSER' } as any);
      const result = guard.canActivate(next, makeState('/some-page'));
      expect(result).toBeTrue();
    });

    it('should return undefined (fall through) when authenticateWithCurrentUser returns null and still not authenticated', () => {
      authServiceSpy.authenticateWithCurrentUser.and.returnValue(null);
      authServiceSpy.isAuthenticated.and.returnValues(false, false);
      authServiceSpy.getUser.and.returnValue({ Code: 'NORMALUSER' } as any);
      const result = guard.canActivate(next, makeState('/some-page'));
      expect(result).toBeUndefined();
    });

    it('should check document-viewer case insensitively', () => {
      authServiceSpy.authenticateWithCurrentUser.and.returnValue(null);
      const state = makeState('/some/Document-Viewer/path');
      const result = guard.canActivate(next, state);
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/some/Document-Viewer/path']);
      expect(result).toBeTrue();
    });

    it('should check pdf-viewer before route from authenticateWithCurrentUser', () => {
      authServiceSpy.authenticateWithCurrentUser.and.returnValue('/home');
      const state = makeState('/some/pdf-viewer/path');
      const result = guard.canActivate(next, state);
      // pdf-viewer check comes first
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/some/pdf-viewer/path']);
      expect(result).toBeTrue();
    });
  });

  // ---- NOT AUTHENTICATED, getUser returns null / FOCUSRDE ----

  describe('when user is not authenticated and getUser returns null or FOCUSRDE user', () => {
    beforeEach(() => {
      authServiceSpy.isAuthenticated.and.returnValue(false);
    });

    it('should call loginAsGuest when url starts with /rde/home', () => {
      authServiceSpy.getUser.and.returnValue(null);
      const guestPromise = Promise.resolve(true);
      authServiceSpy.loginAsGuest.and.returnValue(guestPromise);
      const state = makeState('/rde/home');
      const result = guard.canActivate(next, state);
      expect(authServiceSpy.loginAsGuest).toHaveBeenCalledWith('/rde/home');
      expect(result).toBe(guestPromise);
    });

    it('should call loginAsGuest when url starts with /focus/', () => {
      authServiceSpy.getUser.and.returnValue(null);
      const guestPromise = Promise.resolve(true);
      authServiceSpy.loginAsGuest.and.returnValue(guestPromise);
      const state = makeState('/focus/some-study');
      guard.canActivate(next, state);
      expect(authServiceSpy.loginAsGuest).toHaveBeenCalledWith('/focus/some-study');
    });

    it('should call loginAsGuest when url starts with /preview/', () => {
      authServiceSpy.getUser.and.returnValue(null);
      const guestPromise = Promise.resolve(true);
      authServiceSpy.loginAsGuest.and.returnValue(guestPromise);
      const state = makeState('/preview/something');
      guard.canActivate(next, state);
      expect(authServiceSpy.loginAsGuest).toHaveBeenCalledWith('/preview/something');
    });

    it('should call loginAsGuest case insensitively for /RDE/Home', () => {
      authServiceSpy.getUser.and.returnValue(null);
      const guestPromise = Promise.resolve(true);
      authServiceSpy.loginAsGuest.and.returnValue(guestPromise);
      const state = makeState('/RDE/Home');
      guard.canActivate(next, state);
      expect(authServiceSpy.loginAsGuest).toHaveBeenCalledWith('/RDE/Home');
    });

    it('should call loginAsSSOUser and return false for other URLs when getUser is null', () => {
      authServiceSpy.getUser.and.returnValue(null);
      const state = makeState('/some-other-page');
      const result = guard.canActivate(next, state);
      expect(authServiceSpy.loginAsSSOUser).toHaveBeenCalledWith('/some-other-page');
      expect(result).toBeFalse();
    });

    it('should call loginAsSSOUser and return false for other URLs when user code is FOCUSRDE', () => {
      authServiceSpy.getUser.and.returnValue({ Code: 'FOCUSRDE' } as any);
      const state = makeState('/home');
      const result = guard.canActivate(next, state);
      expect(authServiceSpy.loginAsSSOUser).toHaveBeenCalledWith('/home');
      expect(result).toBeFalse();
    });

    it('should return false when state.url is null and getUser returns null', () => {
      authServiceSpy.getUser.and.returnValue(null);
      const state = makeState(null as any);
      const result = guard.canActivate(next, state);
      expect(authServiceSpy.loginAsSSOUser).toHaveBeenCalled();
      expect(result).toBeFalse();
    });

    it('should handle loginAsGuest returning a resolved false promise', async () => {
      authServiceSpy.getUser.and.returnValue(null);
      const guestPromise = Promise.resolve(false);
      authServiceSpy.loginAsGuest.and.returnValue(guestPromise);
      const state = makeState('/rde/home');
      const result = guard.canActivate(next, state);
      expect(await result).toBeFalse();
    });
  });
});
