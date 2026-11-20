import { HttpErrorResponse } from '@angular/common/http';
import { Injector } from '@angular/core';
import { CoreService, HomeService } from 'projects/cm-midas-api';
import { AuthenticationService, LogoutReason } from 'src/cm-services/public-api';
import { ToastrService } from 'ngx-toastr';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { CoreService as CommonService } from 'src/cm-services/core/core.service';
import { ErrorLoggingService } from 'src/cm-services/core/errorLogging.service';
import { GlobalErrorHandler } from './errorhandler';
import { of, throwError } from 'rxjs';

describe('GlobalErrorHandler', () => {
  let handler: GlobalErrorHandler;
  let injectorSpy: jasmine.SpyObj<Injector>;
  let coreServiceSpy: jasmine.SpyObj<CoreService>;
  let toastNotificationSpy: jasmine.SpyObj<ToastNotificationService>;
  let commonServiceSpy: jasmine.SpyObj<CommonService>;
  let authServiceSpy: jasmine.SpyObj<AuthenticationService>;
  let toastrSpy: jasmine.SpyObj<ToastrService>;
  let errorLoggingSpy: jasmine.SpyObj<ErrorLoggingService>;
  let homeServiceSpy: jasmine.SpyObj<HomeService>;

  beforeEach(() => {
    coreServiceSpy = jasmine.createSpyObj('CoreService', ['saveErrorEntry']);
    toastNotificationSpy = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);
    commonServiceSpy = jasmine.createSpyObj('CommonService', ['getCommonCodes']);
    authServiceSpy = jasmine.createSpyObj('AuthenticationService', ['logout', 'getSessionId'], {
      isUserLoggedIn: true
    });
    toastrSpy = jasmine.createSpyObj('ToastrService', ['error']);
    errorLoggingSpy = jasmine.createSpyObj('ErrorLoggingService', ['logErrorToBE']);
    homeServiceSpy = jasmine.createSpyObj('HomeService', ['keepSessionAlive']);

    injectorSpy = jasmine.createSpyObj('Injector', ['get']);
    injectorSpy.get.and.callFake((token: any) => {
      if (token === AuthenticationService) {
        return authServiceSpy;
      }
      if (token === ToastrService) {
        return toastrSpy;
      }
      if (token === ErrorLoggingService) {
        return errorLoggingSpy;
      }
      if (token === HomeService) {
        return homeServiceSpy;
      }
      return null;
    });

    handler = new GlobalErrorHandler(
      injectorSpy,
      coreServiceSpy,
      toastNotificationSpy,
      commonServiceSpy
    );

    // Manually set lazy-injected services since setTimeout won't fire synchronously
    (handler as any).authenticationService = authServiceSpy;
    (handler as any).toaster = toastrSpy;
    (handler as any).errorLoggingService = errorLoggingSpy;
  });

  it('should create', () => {
    expect(handler).toBeTruthy();
  });

  describe('static ErrorPage', () => {
    it('should equal /CriticalError', () => {
      expect(GlobalErrorHandler.ErrorPage).toBe('/CriticalError');
    });
  });

  describe('handleError', () => {
    it('should return early when error is null', () => {
      handler.handleError(null);
      expect(errorLoggingSpy.logErrorToBE).not.toHaveBeenCalled();
    });

    it('should return early when error is undefined', () => {
      handler.handleError(undefined);
      expect(errorLoggingSpy.logErrorToBE).not.toHaveBeenCalled();
    });

    it('should return early when error is falsy (0)', () => {
      handler.handleError(0);
      expect(errorLoggingSpy.logErrorToBE).not.toHaveBeenCalled();
    });

    it('should return early when error is empty string', () => {
      handler.handleError('');
      expect(errorLoggingSpy.logErrorToBE).not.toHaveBeenCalled();
    });

    it('should unwrap zone.js promise rejection and handle the inner rejection', () => {
      const innerError = new HttpErrorResponse({
        status: 400,
        statusText: 'Bad Request',
        url: '/api/test'
      });
      const zoneWrapped = { promise: Promise.resolve(), rejection: innerError };

      spyOn(GlobalErrorHandler, 'logError');

      handler.handleError(zoneWrapped);

      expect(errorLoggingSpy.logErrorToBE).toHaveBeenCalledWith(innerError);
      expect(GlobalErrorHandler.logError).toHaveBeenCalledWith(innerError, true);
    });

    it('should call logout with Unauthorized reason on 401 HttpErrorResponse', () => {
      const error = new HttpErrorResponse({
        status: 401,
        statusText: 'Unauthorized',
        url: '/api/secure'
      });

      spyOn(GlobalErrorHandler, 'logError');

      handler.handleError(error);

      expect(authServiceSpy.logout).toHaveBeenCalledWith(LogoutReason.Unauthorized);
    });

    it('should not call logout on 401 if authenticationService is not set', () => {
      (handler as any).authenticationService = null;

      const error = new HttpErrorResponse({
        status: 401,
        statusText: 'Unauthorized',
        url: '/api/secure'
      });

      spyOn(GlobalErrorHandler, 'logError');

      handler.handleError(error);

      expect(authServiceSpy.logout).not.toHaveBeenCalled();
    });

    it('should call keepSessionAlive on 500 error when user is logged in', () => {
      homeServiceSpy.keepSessionAlive.and.returnValue(of({ Terminate: false }) as any);

      const error = new HttpErrorResponse({
        status: 500,
        statusText: 'Internal Server Error',
        url: '/api/data'
      });

      spyOn(GlobalErrorHandler, 'logError');

      handler.handleError(error);

      expect(homeServiceSpy.keepSessionAlive).toHaveBeenCalled();
      expect(toastNotificationSpy.genericToast).toHaveBeenCalled();
    });

    it('should logout with SessionExpired if keepSessionAlive returns Terminate=true', () => {
      homeServiceSpy.keepSessionAlive.and.returnValue(of({ Terminate: true }) as any);

      const error = new HttpErrorResponse({
        status: 500,
        statusText: 'Internal Server Error',
        url: '/api/data'
      });

      spyOn(GlobalErrorHandler, 'logError');

      handler.handleError(error);

      expect(authServiceSpy.logout).toHaveBeenCalledWith(LogoutReason.SessionExpired);
      expect(toastNotificationSpy.genericToast).not.toHaveBeenCalled();
    });

    it('should show error toast and log error if keepSessionAlive fails', () => {
      homeServiceSpy.keepSessionAlive.and.returnValue(throwError(() => new Error('network')));

      const error = new HttpErrorResponse({
        status: 500,
        statusText: 'Internal Server Error',
        url: '/api/data'
      });

      spyOn(GlobalErrorHandler, 'logError');

      handler.handleError(error);

      // logError called for original error + for the keepSessionAlive error
      expect(GlobalErrorHandler.logError).toHaveBeenCalledTimes(2);
      expect(toastNotificationSpy.genericToast).toHaveBeenCalled();
    });

    it('should skip keepSessionAlive for keepsessionalive URLs and show a Connection Lost toast (AB#1807737)', () => {
      authServiceSpy.getSessionId.and.returnValue(441258);

      const error = new HttpErrorResponse({
        status: 500,
        statusText: 'Internal Server Error',
        url: '/api/KeepSessionAlive'
      });

      spyOn(GlobalErrorHandler, 'logError');

      handler.handleError(error);

      expect(homeServiceSpy.keepSessionAlive).not.toHaveBeenCalled();
      expect(toastNotificationSpy.genericToast).toHaveBeenCalledWith(
        'Connection Lost',
        'Your connection to the Midas server has been lost.\nSession ID: 441258',
        'error',
        'Click to copy details to clipboard',
        error
      );
    });

    it('should skip keepSessionAlive when user is not logged in', () => {
      Object.defineProperty(authServiceSpy, 'isUserLoggedIn', { value: false });

      const error = new HttpErrorResponse({
        status: 500,
        statusText: 'Internal Server Error',
        url: '/api/data'
      });

      spyOn(GlobalErrorHandler, 'logError');

      handler.handleError(error);

      expect(homeServiceSpy.keepSessionAlive).not.toHaveBeenCalled();
      expect(toastNotificationSpy.genericToast).toHaveBeenCalled();
    });

    it('should skip keepSessionAlive when authenticationService is null on 500', () => {
      (handler as any).authenticationService = null;

      const error = new HttpErrorResponse({
        status: 500,
        statusText: 'Internal Server Error',
        url: '/api/data'
      });

      spyOn(GlobalErrorHandler, 'logError');

      handler.handleError(error);

      expect(homeServiceSpy.keepSessionAlive).not.toHaveBeenCalled();
      expect(toastNotificationSpy.genericToast).toHaveBeenCalled();
    });

    it('should show toast for non-401 and non-500 HttpErrorResponse', () => {
      const error = new HttpErrorResponse({
        status: 403,
        statusText: 'Forbidden',
        url: '/api/forbidden'
      });

      spyOn(GlobalErrorHandler, 'logError');

      handler.handleError(error);

      expect(toastNotificationSpy.genericToast).toHaveBeenCalled();
      expect(authServiceSpy.logout).not.toHaveBeenCalled();
    });

    it('should not show toast for non-HttpErrorResponse errors', () => {
      const error = new Error('Regular error');

      spyOn(GlobalErrorHandler, 'logError').and.callFake(() => { /* swallow throw */ });

      try {
        handler.handleError(error);
      } catch (e) {
        // logError with throwError=true will throw
      }

      expect(toastNotificationSpy.genericToast).not.toHaveBeenCalled();
    });

    it('should handle 500 error with null URL', () => {
      const error = new HttpErrorResponse({
        status: 500,
        statusText: 'Internal Server Error',
        url: null
      });

      spyOn(GlobalErrorHandler, 'logError');

      handler.handleError(error);

      // url?.toLowerCase().indexOf('keepsessionalive') will be undefined/falsy
      // so condition fails, goes to else branch (showErrorToast)
      expect(toastNotificationSpy.genericToast).toHaveBeenCalled();
    });
  });

  describe('showErrorToast', () => {
    it('should use error.error.Error when present', () => {
      const error = new HttpErrorResponse({
        status: 500,
        statusText: 'Internal Server Error',
        url: '/api/data',
        error: { Error: 'Custom server error message' }
      });

      (handler as any).showErrorToast(error);

      expect(toastNotificationSpy.genericToast).toHaveBeenCalledWith(
        'Server Error',
        'Custom server error message /api/data',
        'error',
        'Click to copy details to clipboard',
        error
      );
    });

    it('should use statusText when error.error.Error is absent', () => {
      const error = new HttpErrorResponse({
        status: 500,
        statusText: 'Internal Server Error',
        url: '/api/data'
      });

      (handler as any).showErrorToast(error);

      expect(toastNotificationSpy.genericToast).toHaveBeenCalledWith(
        'Server Error',
        'Internal Server Error /api/data',
        'error',
        'Click to copy details to clipboard',
        error
      );
    });

    it('should use statusText when error.error is null', () => {
      const error = new HttpErrorResponse({
        status: 500,
        statusText: 'Server Error',
        url: '/api/fail',
        error: null
      });

      (handler as any).showErrorToast(error);

      expect(toastNotificationSpy.genericToast).toHaveBeenCalledWith(
        'Server Error',
        'Server Error /api/fail',
        'error',
        'Click to copy details to clipboard',
        error
      );
    });
  });

  describe('showErrorToast — Connection Lost (AB#1807737)', () => {
    it('should show a Connection Lost toast with Session ID when status is 0', () => {
      authServiceSpy.getSessionId.and.returnValue(441322);

      const error = new HttpErrorResponse({
        status: 0,
        statusText: 'Unknown Error',
        url: '/api/data'
      });

      (handler as any).showErrorToast(error);

      expect(toastNotificationSpy.genericToast).toHaveBeenCalledWith(
        'Connection Lost',
        'Your connection to the Midas server has been lost.\nSession ID: 441322',
        'error',
        'Click to copy details to clipboard',
        error
      );
    });

    it('should show a Connection Lost toast when the URL contains keepsessionalive, regardless of status', () => {
      authServiceSpy.getSessionId.and.returnValue(441322);

      const error = new HttpErrorResponse({
        status: 500,
        statusText: 'Internal Server Error',
        url: 'https://host/api/home/keepsessionalive/'
      });

      (handler as any).showErrorToast(error);

      expect(toastNotificationSpy.genericToast).toHaveBeenCalledWith(
        'Connection Lost',
        'Your connection to the Midas server has been lost.\nSession ID: 441322',
        'error',
        'Click to copy details to clipboard',
        error
      );
    });

    it('should omit the Session ID line when no session id is available', () => {
      authServiceSpy.getSessionId.and.returnValue(null);

      const error = new HttpErrorResponse({
        status: 0,
        statusText: 'Unknown Error',
        url: '/api/data'
      });

      (handler as any).showErrorToast(error);

      expect(toastNotificationSpy.genericToast).toHaveBeenCalledWith(
        'Connection Lost',
        'Your connection to the Midas server has been lost.',
        'error',
        'Click to copy details to clipboard',
        error
      );
    });

    it('should omit the Session ID line when authenticationService is unavailable', () => {
      (handler as any).authenticationService = null;

      const error = new HttpErrorResponse({
        status: 0,
        statusText: 'Unknown Error',
        url: '/api/data'
      });

      (handler as any).showErrorToast(error);

      expect(toastNotificationSpy.genericToast).toHaveBeenCalledWith(
        'Connection Lost',
        'Your connection to the Midas server has been lost.',
        'error',
        'Click to copy details to clipboard',
        error
      );
    });

    it('should NOT show Connection Lost wording for a non-zero status, non-keepsessionalive error', () => {
      const error = new HttpErrorResponse({
        status: 404,
        statusText: 'Not Found',
        url: '/api/missing'
      });

      (handler as any).showErrorToast(error);

      expect(toastNotificationSpy.genericToast).toHaveBeenCalledWith(
        'Server Error',
        'Not Found /api/missing',
        'error',
        'Click to copy details to clipboard',
        error
      );
    });
  });

  describe('static logError', () => {
    beforeEach(() => {
      spyOn(console, 'error');
      spyOn(console, 'table');
    });

    it('should return early for formly "Cannot set property model" error', () => {
      const error = new Error('Cannot set property model of [object Object]');

      GlobalErrorHandler.logError(error, true);

      expect(console.error).not.toHaveBeenCalled();
    });

    it('should return early for formly "setting getter-only property model" error', () => {
      const error = new Error('setting getter-only property "model"');

      GlobalErrorHandler.logError(error, true);

      expect(console.error).not.toHaveBeenCalled();
    });

    it('should return early for formly "Attempted to assign to readonly property" error', () => {
      const error = new Error('Attempted to assign to readonly property.');

      GlobalErrorHandler.logError(error, true);

      expect(console.error).not.toHaveBeenCalled();
    });

    it('should not return early when error.message is null', () => {
      const error = { message: null };

      expect(() => GlobalErrorHandler.logError(error, true)).toThrow(error as any);
      expect(console.error).toHaveBeenCalledWith('Unknown error');
    });

    it('should not return early when error has no message property', () => {
      const error = { someOther: 'prop' };

      expect(() => GlobalErrorHandler.logError(error, true)).toThrow(error as any);
      expect(console.error).toHaveBeenCalledWith('Unknown error');
    });

    it('should log HttpErrorResponse with API Exception message', () => {
      const error = new HttpErrorResponse({
        status: 404,
        statusText: 'Not Found',
        url: '/api/missing'
      });

      GlobalErrorHandler.logError(error, true);

      expect(console.error).toHaveBeenCalledWith(
        jasmine.stringContaining('Midas API Exception')
      );
      expect(console.error).toHaveBeenCalledWith(error);
    });

    it('should not throw for HttpErrorResponse even if throwError is true', () => {
      const error = new HttpErrorResponse({
        status: 500,
        statusText: 'Server Error',
        url: '/api/fail'
      });

      expect(() => GlobalErrorHandler.logError(error, true)).not.toThrow();
    });

    it('should not throw for HttpErrorResponse when throwError is false', () => {
      const error = new HttpErrorResponse({
        status: 500,
        statusText: 'Server Error',
        url: '/api/fail'
      });

      expect(() => GlobalErrorHandler.logError(error, false)).not.toThrow();
      expect(console.error).toHaveBeenCalledWith(error);
    });

    it('should log and throw for Error instance when throwError is true', () => {
      const error = new Error('Something went wrong');

      expect(() => GlobalErrorHandler.logError(error, true)).toThrow(error);
      expect(console.error).toHaveBeenCalledWith(error);
    });

    it('should log but not throw for Error instance when throwError is false', () => {
      const error = new Error('Something went wrong');

      expect(() => GlobalErrorHandler.logError(error, false)).not.toThrow();
      expect(console.error).toHaveBeenCalledWith(error);
    });

    it('should log "Unknown error" for non-Error, non-HttpErrorResponse objects', () => {
      const error = 'string error';

      expect(() => GlobalErrorHandler.logError(error, true)).toThrow('string error');
      expect(console.error).toHaveBeenCalledWith('Unknown error');
      expect(console.error).toHaveBeenCalledWith('string error');
    });

    it('should not throw unknown error when throwError is false', () => {
      const error = { custom: 'object error' };

      expect(() => GlobalErrorHandler.logError(error, false)).not.toThrow();
      expect(console.error).toHaveBeenCalledWith('Unknown error');
      expect(console.error).toHaveBeenCalledWith(error);
    });

    it('should call StackTrace.fromError for Error instances and log frames with projects path', (done) => {
      const error = new Error('Test stack trace');
      // StackTrace.fromError is async, so we need to handle the promise
      GlobalErrorHandler.logError(error, false);

      // Give the StackTrace promise time to resolve
      setTimeout(() => {
        expect(console.error).toHaveBeenCalledWith(error);
        done();
      }, 100);
    });

    it('should call console.table when StackTrace returns frames with projects in fileName', (done) => {
      const error = new Error('Test with projects path');

      // Mock StackTrace to return frames with 'projects' in the fileName
      const StackTrace = (window as any).StackTrace || require('stacktrace-js');
      spyOn(StackTrace, 'fromError').and.returnValue(
        Promise.resolve([
          { fileName: 'http://localhost/projects/cm-midas-api/src/service.ts', lineNumber: 10, columnNumber: 5 },
          { fileName: 'http://localhost/projects/cm-core/src/component.ts', lineNumber: 20, columnNumber: 3 },
        ])
      );

      GlobalErrorHandler.logError(error, false);

      setTimeout(() => {
        expect(console.table).toHaveBeenCalled();
        done();
      }, 100);
    });
  });
});
