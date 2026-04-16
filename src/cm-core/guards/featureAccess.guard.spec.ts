import { FeatureAccessGuard } from './featureAccess.guard';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, convertToParamMap } from '@angular/router';
import { AuthenticationService, OpenitemsService } from 'src/cm-services/public-api';
import { GlobalErrorHandler } from '../classes/errorhandler';


describe('FeatureAccessGuard', () => {
  let guard: FeatureAccessGuard;
  let routerSpy: jasmine.SpyObj<Router>;
  let authServiceSpy: jasmine.SpyObj<AuthenticationService>;
  let openItemServiceSpy: jasmine.SpyObj<OpenitemsService>;

  function makeNext(functionCode: string | null): ActivatedRouteSnapshot {
    const snapshot = {
      paramMap: convertToParamMap(functionCode ? { FunctionCode: functionCode } : {}),
    } as unknown as ActivatedRouteSnapshot;
    return snapshot;
  }

  function makeState(url: string): RouterStateSnapshot {
    return { url } as RouterStateSnapshot;
  }

  beforeEach(() => {
    routerSpy = jasmine.createSpyObj('Router', ['parseUrl'], { url: '/home' });
    routerSpy.parseUrl.and.callFake((url: string) => {
      const urlTree = new UrlTree();
      (urlTree as any)._url = url;
      urlTree.queryParams = {};
      return urlTree;
    });

    authServiceSpy = jasmine.createSpyObj('AuthenticationService', [
      'hasFunctionOrWorklistFunctionSecurity',
    ]);

    openItemServiceSpy = jasmine.createSpyObj('OpenitemsService', [
      'checkTraversalStatus',
      'getItemIndexByProp',
      'cameFromWorklist',
    ]);

    guard = new FeatureAccessGuard(routerSpy, authServiceSpy, openItemServiceSpy);
  });

  it('should be created', () => {
    expect(guard).toBeTruthy();
  });

  // ---- NO FUNCTION CODE ----

  describe('when no FunctionCode is provided', () => {
    it('should return UrlTree for error page when FunctionCode is null', () => {
      const result = guard.canActivate(makeNext(null), makeState('/some-page'));
      expect(routerSpy.parseUrl).toHaveBeenCalledWith(GlobalErrorHandler.ErrorPage);
      expect(result instanceof UrlTree).toBeTrue();
    });
  });

  // ---- WORKLIST URL ----

  describe('when state.url starts with /worklist', () => {
    it('should set functionCode to STW and check security', () => {
      authServiceSpy.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      openItemServiceSpy.getItemIndexByProp.and.returnValue(-1);
      const result = guard.canActivate(makeNext(null), makeState('/worklist'));
      expect(authServiceSpy.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith('STW' as any, true, false);
      expect(result).toBeTrue();
    });
  });

  // ---- COMING FROM WORKLIST ----

  describe('when router.url starts with /worklist', () => {
    beforeEach(() => {
      (Object.getOwnPropertyDescriptor(routerSpy, 'url')!.get as jasmine.Spy).and.returnValue('/worklist');
    });

    it('should use worklist permissions when checkTraversalStatus returns true', () => {
      openItemServiceSpy.checkTraversalStatus.and.returnValue(true);
      authServiceSpy.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      const result = guard.canActivate(makeNext('CM'), makeState('/casemanagement/123'));
      expect(openItemServiceSpy.checkTraversalStatus).toHaveBeenCalled();
      expect(authServiceSpy.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith('CM' as any, true, true);
      expect(result).toBeTrue();
    });

    it('should not use worklist permissions when checkTraversalStatus returns false', () => {
      openItemServiceSpy.checkTraversalStatus.and.returnValue(false);
      authServiceSpy.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      const result = guard.canActivate(makeNext('CM'), makeState('/casemanagement/123'));
      expect(authServiceSpy.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith('CM' as any, true, false);
      expect(result).toBeTrue();
    });
  });

  // ---- COMING FROM HOME (email hyperlink traversal) ----

  describe('when router.url starts with /home but is not exactly /home', () => {
    beforeEach(() => {
      (Object.getOwnPropertyDescriptor(routerSpy, 'url')!.get as jasmine.Spy).and.returnValue('/home/something');
    });

    it('should use worklist permissions when checkTraversalStatus returns true', () => {
      openItemServiceSpy.checkTraversalStatus.and.returnValue(true);
      authServiceSpy.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      const result = guard.canActivate(makeNext('CM'), makeState('/casemanagement/123'));
      expect(authServiceSpy.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith('CM' as any, true, true);
      expect(result).toBeTrue();
    });

    it('should not use worklist permissions when checkTraversalStatus returns false', () => {
      openItemServiceSpy.checkTraversalStatus.and.returnValue(false);
      openItemServiceSpy.getItemIndexByProp.and.returnValue(-1);
      authServiceSpy.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      const result = guard.canActivate(makeNext('CM'), makeState('/casemanagement/123'));
      expect(authServiceSpy.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith('CM' as any, true, false);
    });
  });

  // ---- ELSE BRANCH: pill traversal ----

  describe('when router.url is /home (exactly)', () => {
    beforeEach(() => {
      (Object.getOwnPropertyDescriptor(routerSpy, 'url')!.get as jasmine.Spy).and.returnValue('/home');
    });

    it('should use worklist permissions when pill was opened from worklist', () => {
      openItemServiceSpy.getItemIndexByProp.and.returnValue(2);
      openItemServiceSpy.cameFromWorklist.and.returnValue(true);
      authServiceSpy.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      const result = guard.canActivate(makeNext('CM'), makeState('/casemanagement/123'));
      expect(openItemServiceSpy.getItemIndexByProp).toHaveBeenCalledWith('route', '/casemanagement/123');
      expect(openItemServiceSpy.cameFromWorklist).toHaveBeenCalledWith(2);
      expect(authServiceSpy.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith('CM' as any, true, true);
      expect(result).toBeTrue();
    });

    it('should not use worklist permissions when traversalIndex is -1', () => {
      openItemServiceSpy.getItemIndexByProp.and.returnValue(-1);
      authServiceSpy.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      const result = guard.canActivate(makeNext('CM'), makeState('/casemanagement/123'));
      expect(authServiceSpy.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith('CM' as any, true, false);
      expect(result).toBeTrue();
    });

    it('should not use worklist permissions when cameFromWorklist returns false', () => {
      openItemServiceSpy.getItemIndexByProp.and.returnValue(2);
      openItemServiceSpy.cameFromWorklist.and.returnValue(false);
      authServiceSpy.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      const result = guard.canActivate(makeNext('CM'), makeState('/casemanagement/123'));
      expect(authServiceSpy.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith('CM' as any, true, false);
      expect(result).toBeTrue();
    });
  });

  // ---- NO ACCESS: error page ----

  describe('when user does not have security', () => {
    beforeEach(() => {
      (Object.getOwnPropertyDescriptor(routerSpy, 'url')!.get as jasmine.Spy).and.returnValue('/home');
      openItemServiceSpy.getItemIndexByProp.and.returnValue(-1);
    });

    it('should return UrlTree with access queryParam when hasFunctionOrWorklistFunctionSecurity returns false', () => {
      authServiceSpy.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      const result = guard.canActivate(makeNext('CM'), makeState('/casemanagement/123'));
      expect(routerSpy.parseUrl).toHaveBeenCalledWith(GlobalErrorHandler.ErrorPage);
      expect(result instanceof UrlTree).toBeTrue();
      expect((result as UrlTree).queryParams).toEqual({ access: 'CM' });
    });
  });

  // ---- QUALITY MANAGEMENT COPY-TO-QM ----

  describe('when url starts with /qualitymanagement/ and primary security fails', () => {
    beforeEach(() => {
      (Object.getOwnPropertyDescriptor(routerSpy, 'url')!.get as jasmine.Spy).and.returnValue('/home');
      openItemServiceSpy.getItemIndexByProp.and.returnValue(-1);
    });

    it('should return true when REXQM security check passes', () => {
      authServiceSpy.hasFunctionOrWorklistFunctionSecurity.and.callFake(
        (code: string, _a: boolean, _b: boolean, _c?: boolean, _d?: boolean) => {
          if (code === 'REXQM') return true;
          return false;
        }
      );
      const result = guard.canActivate(makeNext('QM'), makeState('/qualitymanagement/123'));
      expect(authServiceSpy.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith('REXQM' as any, true, true, true, false);
      expect(result).toBeTrue();
    });

    it('should return undefined (fall through) when both primary and REXQM security fail', () => {
      authServiceSpy.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      const result = guard.canActivate(makeNext('QM'), makeState('/qualitymanagement/123'));
      expect(result).toBeUndefined();
    });

    it('should handle case-insensitive /QualityManagement/ url', () => {
      authServiceSpy.hasFunctionOrWorklistFunctionSecurity.and.callFake(
        (code: string, _a: boolean, _b: boolean, _c?: boolean, _d?: boolean) => {
          if (code === 'REXQM') return true;
          return false;
        }
      );
      const result = guard.canActivate(makeNext('QM'), makeState('/QualityManagement/456'));
      expect(result).toBeTrue();
    });
  });

  // ---- WORKLIST URL overrides FunctionCode ----

  describe('worklist url overrides FunctionCode from paramMap', () => {
    it('should use STW even when FunctionCode param is something else', () => {
      (Object.getOwnPropertyDescriptor(routerSpy, 'url')!.get as jasmine.Spy).and.returnValue('/home');
      openItemServiceSpy.getItemIndexByProp.and.returnValue(-1);
      authServiceSpy.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      const result = guard.canActivate(makeNext('CM'), makeState('/worklist'));
      // FunctionCode is overridden to 'STW' because state.url starts with /worklist
      expect(authServiceSpy.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith('STW' as any, true, false);
      expect(result).toBeTrue();
    });
  });
});
