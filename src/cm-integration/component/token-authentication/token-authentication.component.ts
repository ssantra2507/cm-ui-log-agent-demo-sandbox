import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { AuthenticationService } from 'src/cm-services/public-api';
/** Token Authentication Component for .Net Integration */
@Component({
  standalone: false,
  selector: 'cm-app-token-authentication', // eslint-disable-line
  templateUrl: './token-authentication.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./token-authentication.component.css'],
})
export class TokenAuthenticationComponent extends CleanUpComponent implements OnInit {
  /**
   * Creates an instance of TokenAuthenticationComponent.
   * @param route to access current ActivatedRoute.
   * @param authenticationService service to control the business logic for the token validation.
   * @param router to access current Router
   */
  constructor(
    private route: ActivatedRoute,
    private authenticationService: AuthenticationService,
    private router: Router
  ) {
    super();
  }
  /** on init */
  ngOnInit() {
    const token = this.route.snapshot.paramMap.get('token');
    const user = this.route.snapshot.paramMap.get('usercode');
    if (token && user) {
      this.authenticationService.validateToken(token, user, this.route, this.router);
    }
    this.subSink.sink = this.authenticationService.integrationStatus$.subscribe((status) => {
      if (status?.length > 0) {
        this.authenticationService.clearStatus();
        this.router.navigate(['/login']);
      }
    });
  }
}
