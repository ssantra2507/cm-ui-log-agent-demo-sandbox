import { Injectable } from '@angular/core';
import { CanActivate, ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { Observable } from 'rxjs';
import { AuthenticationService, OpenitemsService } from 'src/cm-services/public-api';
import { GlobalErrorHandler } from '../classes/errorhandler';

/** injectable declaration for the feature access guard */
@Injectable({
  providedIn: 'root',
})

/** FeatureAccessGuard works to ensure that users can only access features they have access to. */
export class FeatureAccessGuard implements CanActivate {
  /** constructor for FeatureAccess Guard
   * @param router is the router being used in the application
   * @param authenticationService is the authentication service used to check for the active authentication state
   * @param openItemService is the open items service for when determining source if clicking on a pill.
   */
  constructor(
    public router: Router,
    private authenticationService: AuthenticationService,
    public openItemService: OpenitemsService
  ) {}
  /** canActivate method checks for the current user's access for the application and if the
   *  user doesn't have access to the provided feature it re-routes to the "no access" page.
   * @param next - ActivatedRouteSnapshot - used to see where we were.
   * @param state - RouterStateSnapshot - used to see the current status of the router.
   */
  canActivate(
    next: ActivatedRouteSnapshot,
    state: RouterStateSnapshot
  ): Observable<boolean | UrlTree> | Promise<boolean | UrlTree> | boolean | UrlTree {
    let functionCode = null;

    functionCode = next.paramMap.get('FunctionCode');

    // Worklist is not driven from dropdown menu
    if (state.url.startsWith('/worklist')) {
      functionCode = 'STW';
    }
    if (functionCode) {
      let useWorkListPermissions = false;
      if (this.router.url.startsWith('/worklist')) {
        // Coming from worklist.
        useWorkListPermissions = this.openItemService.checkTraversalStatus();
      } else if (
        this.router.url.startsWith('/home') &&
        this.router.url !== '/home' &&
        this.openItemService.checkTraversalStatus()
      ) {
        // This is a traversal FROM the home page, which means it is an e-mail hyperlink call.
        useWorkListPermissions = true;
      } else {
        const traversalIndex = this.openItemService.getItemIndexByProp('route', state.url);
        useWorkListPermissions = traversalIndex >= 0 ? this.openItemService.cameFromWorklist(traversalIndex) : false;
      }
      if (
        this.authenticationService.hasFunctionOrWorklistFunctionSecurity(functionCode, true, useWorkListPermissions)
      ) {
        return true;
      }
      // Need to do this additional check to allow the User to do CopytoQM functionality in RiskEvent when User has permission
      //for RiskEvent Entry (RE) and Copyto QM(REXQM) but do not have access to QM Entry or QM Inquiry.
      // We need to show the QM Event form in Read only mode once QM Event is created successfully.User Permissions for QM module(either Function or Worklist tab) are irrelevant in this scenario.
      else if (state?.url?.toLowerCase().startsWith('/qualitymanagement/')) {
        if (this.authenticationService.hasFunctionOrWorklistFunctionSecurity('REXQM', true, true, true, false)) {
          return true;
        }
      }
      // A user with Infection Control access (IE/II) but no Microbiology Entry/Inquiry access (MICE/MICI)
      // still needs to open a microbiology result reached via Infection Control's "More…" redirect — the
      // form is then shown in Read-Only mode (InfectionResultEntryComponent forces isInquiryMode when
      // MICE/MICI are both missing). Stakeholder decision 2026-08-21: show read-only instead of hiding
      // the redirect, mirroring the Risk Event -> QM `REXQM` read-only pattern above.
      else if (state?.url?.toLowerCase().startsWith('/microbiology/microresult')) {
        if (
          this.authenticationService.hasFunctionOrWorklistFunctionSecurity('IE', true, useWorkListPermissions) ||
          this.authenticationService.hasFunctionOrWorklistFunctionSecurity('II', true, useWorkListPermissions)
        ) {
          return true;
        }
        const securityURL = this.router.parseUrl(GlobalErrorHandler.ErrorPage);
        securityURL.queryParams = { access: functionCode };
        return securityURL;
      } else {
        const securityURL = this.router.parseUrl(GlobalErrorHandler.ErrorPage);
        securityURL.queryParams = { access: functionCode };
        return securityURL;
      }
    } else {
      // No function code for whatever reason. Error.
      return this.router.parseUrl(GlobalErrorHandler.ErrorPage);
    }
  }
}
