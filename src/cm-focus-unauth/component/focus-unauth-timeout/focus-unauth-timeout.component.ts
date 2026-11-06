import { Component, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AuthenticationService, LogoutReason } from 'src/cm-services/core/authentication.service';

/** Feature component for timeout screen */
@Component({
  standalone: false,
  selector: 'lib-cm-focus-unauth-timeout',
  templateUrl: './focus-unauth-timeout.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./focus-unauth-timeout.component.scss'],
})
export class FocusUnauthTimeoutComponent {
  public LogoutReason = LogoutReason;

  /**
   * Creates an instance of rde home component.
   * @param route - ActivatedRoute - Used to navigate
   * @param authenticationService is the instance of AuthenticationService
   */
  constructor(public route: ActivatedRoute, public authenticationService: AuthenticationService) {}
}
