import { AuthenticationGuard } from 'src/app/cm-core/guards/authentication.guard';
import { Router } from '@angular/router';
import { AuthenticationService } from 'src/app/cm-services/core/authentication.service';
import { Injectable } from '@angular/core';
/**
 * injectable declaration for the Focus (Unauthenticated) authentication guard
 */
@Injectable({
  providedIn: 'root',
})
/**
 * FocusUnauthAuthenticationGuard works to ensure that unauthenticated users get routed to the rdelogin page
 */
export class FocusUnauthAuthenticationGuard extends AuthenticationGuard {
  /** constructor for Authentication Guard
   * @param focusUnauthRouter is the router being used in the application
   * @param focusUnauthAuthenticationService is the authentication service used to check for the active authentication state
   */
  constructor(public focusUnauthRouter: Router, public focusUnauthAuthenticationService: AuthenticationService) {
    super(focusUnauthRouter, focusUnauthAuthenticationService);
    this.login = '/focus';
  }
}
