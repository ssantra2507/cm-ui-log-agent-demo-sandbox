import { Component, HostListener, OnInit } from '@angular/core';
import { NavigationEnd, NavigationStart, Router } from '@angular/router';
import { TooltipConfig } from 'ngx-bootstrap/tooltip';
import { filter } from 'rxjs/operators';
import { Utilities } from 'src/cm-core/classes/utilities';
import { EnvironmentService } from 'src/cm-services/core/environment.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { AuthenticationService } from 'src/cm-services/public-api';
import { setTheme } from 'ngx-bootstrap/utils';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { AuthService } from 'projects/cm-midas-api';

/** application component, this is the main component for the Care Management Angular application */
@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss'],
  providers: [TooltipConfig],
})

/** AppComponent is the main component for the Care Management application */
export class AppComponent implements OnInit {
  /** title is the application title */
  title = 'cm-app';

  /** constructor for the AppComponent
   * @param authenticationService the authentication service manages the application authentication.
   * if the application is not authenticated properly it routes to the login screen.
   * @param coreService is the core service
   * @param router the router service manages url routing
   * @param titleService the title service manages the browser tab title
   * @param rulesService the rules service
   */
  constructor(
    private authenticationService: AuthenticationService,
    private router: Router,
    private rulesService: RulesService,
    private fieldRulesService: FieldRulesService,
    tooltipConfig: TooltipConfig,
    private environmentService: EnvironmentService,
    private sessionStorage: SessionStorageService,
    private authService: AuthService
  ) {
    tooltipConfig.delay = 750;
    setTheme('bs5');
  }

  /** Initialization */
  ngOnInit() {
    window.addEventListener('storage', (event: StorageEvent) => {
      {
        if (event.key === 'logout-event') {
          setTimeout(() => {
            const userID = this.authenticationService.getUser().Code;
            this.authService.getIsLoggedInFlag(userID).subscribe((data) => {
              if (!data) {
                this.authService.logout();
                this.authenticationService.idle.stop();
                const signonurl = this.sessionStorage.getItemAsString('signonurl');
                window.location.href = signonurl;
                this.authenticationService.CMCleanup(true);
              }
            });
          }, 500);
        }
      }
    });

    /** Changes Browser Tab Title based on current URL */
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd)).subscribe(() => {
      this.fieldRulesService.setHasRules(false);
      this.fieldRulesService.setShowRules(false);
    });

    this.router.events.pipe(filter((event) => event instanceof NavigationStart)).subscribe(() => {
      this.rulesService.clearWarnings();
    });
  }

  /** Method isAuthenticated checks to see if the user
   * is currently authenticated for routing back to the login screen
   */
  isAuthenticated() {
    return this.authenticationService.isAuthenticated();
  }

  /**
   * Listen to pagehide event like navigating away, closing the tab.
   * And will send the token to backend to purge the locks
   * Note - we have a BackgroundService also running at the webAPI side to invalidate the seesion in case
   * pagehide event fails to detect that user moved away from the application
   */
  @HostListener('window:pagehide') pageHideHandler() {
    if (this.environmentService?.Config?.ApiToken) {
      Utilities.sendBeacon<string>(this.environmentService.PurgeLockURL, this.environmentService?.Config?.ApiToken);
    }
  }
}
