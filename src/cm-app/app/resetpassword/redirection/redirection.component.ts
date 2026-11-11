import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';

@Component({
  selector: 'cm-app-redirection',
  standalone: true,
  imports: [],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: '',
})
export class RedirectionComponent implements OnInit {
  /**
   * @param authenticationService is the authentication service used to manage user authentication and preferences
   */
  constructor(
    private authenticationService: AuthenticationService,
    protected route: ActivatedRoute,
    private router: Router
  ) {}
  ngOnInit() {
    this.authenticationService.resetPasswordToken = this.route.snapshot.paramMap.get('Token');
    this.router.navigate(['Account/updatepassword']);
  }
}
