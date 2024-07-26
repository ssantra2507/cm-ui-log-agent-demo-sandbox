import { AuthenticationGuard } from 'src/cm-core/guards/authentication.guard';
import { Router } from '@angular/router';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { Injectable } from '@angular/core';
/**
 * injectable declaration for the Focus (Unauthenticated) authentication guard
 */
@Injectable({
  providedIn: 'root',
})
/**
 * FormPreviewAuthenticationGuard works to ensure that unauthenticated users get routed to the home page
 */
export class FormPreviewAuthenticationGuard extends AuthenticationGuard {
  /** constructor for Authentication Guard
   * @param formPreviewRouter is the router being used in the application
   * @param formPreviewAuthenticationService is the authentication service used to check for the active authentication state
   */
  constructor(public formPreviewRouter: Router, public formPreviewAuthenticationService: AuthenticationService) {
    super(formPreviewRouter, formPreviewAuthenticationService);
    this.login = '/login';
  }
}
