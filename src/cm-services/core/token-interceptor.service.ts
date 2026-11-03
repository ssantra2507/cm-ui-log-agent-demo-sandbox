import { HttpHandler, HttpInterceptor, HttpRequest } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { EnvironmentService } from './environment.service';

/** injectable declaration for token-interceptor service */
@Injectable({
  providedIn: 'root',
})

/** Token Interceptor Service is a service used to intercept HTTP messages to ensure that
 * all REST requests have authentication information on them.
 */
export class TokenInterceptorService implements HttpInterceptor {
  /** constructor method
   * @param environmentService used to find username and password for the application
   */
  constructor(private environmentService: EnvironmentService) {}

  /** intercept method will intercept all HTTP calls and add basic auth header
   *  and, if available, the session cookie that manages usage of CSP licenses
   * @param request request object
   * @param next the next step in the AJAX call
   */
  intercept(request: HttpRequest<unknown>, next: HttpHandler) {
    // Use this if token auth is being used (new way)
    if (request.url.indexOf(this.environmentService?.Config?.ApiUrl) === 0) {
      request = request.clone({
        headers: request.headers.set('Authorization', 'Bearer ' + this.environmentService.Config.ApiToken),
      });
      // the remembered-device cookie (skips the MFA code) is read by Login and set by CompleteMfaLogin,
      // and the EUM login binding cookie (login CSRF protection) is set by ValidateEUMUser,
      // and EumLogout reads the symplr-session-id cookie to end the EUM session,
      // so only these endpoints need to send/store cookies
      const cookieEndpoints = ['/api/Auth/CompleteMfaLogin', '/api/Auth/Login', '/api/EUM/ValidateEUMUser'];
      // exact match: a plain "includes" would also match /api/EUM/EumLogoutUrl, which needs no cookie
      const isEumLogout = /\/api\/EUM\/EumLogout(\?|$)/.test(request.url);
      if (isEumLogout || cookieEndpoints.some((e) => request.url.includes(e))) {
        request = request.clone({ withCredentials: true });
      }
      // if there is no token, and we are trying to unlock, this is a dispose call after user has been logged out
      // Its not an ideal, to say lightly, but we need it handled on interceptor level, as there are many ways to logout
      // May be in a future we can handle it inside common page/component
      if (
        !this.environmentService.Config.ApiToken &&
        this.environmentService.Config.LockingApiToken &&
        (request.url.indexOf('UnlockFunction') > 0 || request.url.indexOf('AddAccessLog'))
      ) {
        request = request.clone({
          headers: request.headers.set('Authorization', 'Bearer ' + this.environmentService.Config.LockingApiToken),
        });
      }
    }

    return next.handle(request);
  }
}
