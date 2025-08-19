import { Injectable } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivate, Router, RouterStateSnapshot } from '@angular/router';
import { Observable } from 'rxjs';
import { AuthenticationService } from 'src/cm-services/public-api';

/** injectable declaration for the authentication guard */
@Injectable({
  providedIn: 'root',
})

/** AuthenticationGuard works to ensure that unauthenticated users get routed to the login page */
export class AuthenticationGuard implements CanActivate {
  /** constructor for Authentication Guard
   * @param router is the router being used in the application
   * @param authenticationService is the authentication service used to check for the active authentication state
   */
  constructor(public router: Router, private authenticationService: AuthenticationService) {}

  /** Login of authentication guard */
  login = '/login';
  /** canActivate method checks for the current authentication state for the application and if we're not
   * authenticated properly then it re-routes it to the login page.
   */
  canActivate(
    next: ActivatedRouteSnapshot,
    state: RouterStateSnapshot
  ): Observable<boolean> | Promise<boolean> | boolean {
    // User is already authenticated
    if (this.authenticationService?.isAuthenticated()) {
      // Cannot gain access to Care Management w/ any Guest User Account
      if (state.url === '/home' && this.authenticationService?.isGuestUser()) {
        return false;
      }
      // Cannot traverse to Focus (Unauthenticated) if already authenticated in other application (reroute to login)
      if (
        state.url &&
        state.url.toLowerCase().startsWith('/focus/') &&
        this.authenticationService.getUser().Code !== 'FOCUSRDE'
      ) {
        this.router.navigate(['/focus']);
        return false;
      }
      return true;
      // User is not authenticated
    } else {
      // Focus (Unauthenticated) pre-logs guest user in - do not authenticate with current user
      if (this.authenticationService?.getUser() && this.authenticationService?.getUser()?.Code !== 'FOCUSRDE') {
        const route = this.authenticationService?.authenticateWithCurrentUser();
        if (state?.url?.toLowerCase().includes('/document-viewer')) {
          this.router.navigate([state.url]);
          return true;
        }
        if (state?.url?.toLowerCase().includes('/pdf-viewer')) {
          this.router.navigate([state.url]);
          return true;
        }
        if (route) {
          this.router.navigate([route]);
          return true;
        }
        if (this.authenticationService?.isAuthenticated()) {
          return true;
        }
      } else {
        // For RDE & Focus (Unauthenticated), Auto-login using Guest User Account
        // Otherwise, redirect to login and allow for returnUrl parameters
        if (
          state.url &&
          (state.url.toLowerCase().startsWith('/rde/home') ||
            state.url.toLowerCase().startsWith('/focus/') ||
            state.url.toLowerCase().startsWith('/preview/'))
        ) {
          return this.authenticationService?.loginAsGuest(state.url);
        } else {
          this.router.navigate([this.login], { queryParams: { returnUrl: state.url } });
        }
        return false;
      }
    }
  }
}
