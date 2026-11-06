import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { RdeService } from 'src/cm-services/core/rde.service';
import { EMRLinkService } from 'src/cm-services/core/emrlink.service';

/** Feature component for timeout screen */
@Component({
  standalone: false,
  selector: 'lib-cm-rde-timeout',
  templateUrl: './rde-timeout.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./rde-timeout.component.scss'],
})
export class RdeTimeoutComponent implements OnInit {
  /**
   * Creates an instance of rde home component.
   * @param route - ActivatedRoute - Used to navigate
   * @param authenticationService is the instance of AuthenticationService
   * @param rdeService - RdeService used for REST calls and core functionality
   * @param emrLinkingService - EMRLinkService used for processing EMRLink functionality in URL's
   */
  constructor(
    public route: ActivatedRoute,
    public authenticationService: AuthenticationService,
    public rdeService: RdeService,
    public emrLinkingService: EMRLinkService
  ) {}

  /** Initialization Method */
  ngOnInit() {
    this.emrLinkingService.resetParameters();
  }
}
