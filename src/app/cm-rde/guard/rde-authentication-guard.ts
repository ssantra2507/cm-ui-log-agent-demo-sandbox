import { AuthenticationGuard } from 'src/app/cm-core/guards/authentication.guard';
import { Router } from '@angular/router';
import { AuthenticationService } from 'src/app/cm-services/core/authentication.service';
import { Injectable } from '@angular/core';
/**
 * injectable declaration for the rde authentication guard
 */
@Injectable({
  providedIn: 'root',
})
/**
 * RDEAuthenticationGuard works to ensure that unauthenticated users get routed to the rdelogin page
 */
export class RdeAuthenticationGuard extends AuthenticationGuard {
  /** constructor for Authentication Guard
   * @param rdeRouter is the router being used in the application
   * @param RdeAuthenticationService is the authentication service used to check for the active authentication state
   */
  constructor(public rdeRouter: Router, public RdeAuthenticationService: AuthenticationService) {
    super(rdeRouter, RdeAuthenticationService);
    this.login = '/rde/home';
  }
}
