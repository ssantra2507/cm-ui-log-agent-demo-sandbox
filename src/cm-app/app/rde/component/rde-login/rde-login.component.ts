import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { UntypedFormBuilder } from '@angular/forms';
import { AuthService } from 'projects/cm-midas-api';
import { ActivatedRoute, Router } from '@angular/router';
import { DomSanitizer } from '@angular/platform-browser';
import { BsModalService } from 'ngx-bootstrap/modal';
import { DeviceDetectorService } from 'ngx-device-detector';
import { ToastrService } from 'ngx-toastr';
import { AuthenticationService } from 'src/cm-services/public-api';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { MfaFlowService } from 'src/cm-services/core/mfa-flow.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { LoginComponent } from '../../../login/login.component';

/** RDE component for RDE login flow. */
@Component({
  standalone: false,
  // tslint:disable-next-line: component-selector
  selector: 'cm-app-rde-login',
  templateUrl: '../../../login/login.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./rde-login.component.scss', '../../../login/login.component.scss'],
})

/** Export Class for RdeLoginCmponent */
export class RdeLoginComponent extends LoginComponent implements OnInit {
  /** route param for bypass */
  bypassParam: string;

  /**
   * Creates an instance of rde login component.
   * @param fb is the instance of FormBuilder
   * @param authenticationService is the instance of AuthenticationService
   * @param route is the instance of ActivatedRoute
   * @param router is the instance of Router
   * @param toastr is the instance of ToastrSerice
   * @param modalService is the instance BsModalService
   * @param deviceService is the device detector service to see if a user is on a Windows machine
   * @param CommonPropertiesService is the CommonPropertiesService
   * @param sanitizer is the DOM Sanitizer service
   */
  constructor(
    public fb: UntypedFormBuilder,
    public authenticationService: AuthenticationService,
    public route: ActivatedRoute,
    public router: Router,
    public toastr: ToastrService,
    public modalService: BsModalService,
    public deviceService: DeviceDetectorService,
    public commonPropertiesService: CommonPropertiesService,
    public sanitizer: DomSanitizer,
    public authservice: AuthService,
    sessionStorage: SessionStorageService,
    mfaFlowService: MfaFlowService
  ) {
    super(
      fb,
      authenticationService,
      route,
      router,
      toastr,
      modalService,
      deviceService,
      commonPropertiesService,
      sanitizer,
      authservice,
      sessionStorage,
      mfaFlowService
    );
    this.returnURL = '/rde/home';
    this.primaryRoute = this.returnURL;
    this.canChangePrimaryRoute = false;
  }

  /** on init */
  ngOnInit() {
    this.checkSystemStatus();
  }

  /** RDE's login flow, run only once the namespace lock-out gate confirms Midas is available. */
  protected onSystemAvailable(): void {
    this.loginAsSSOUser();
    this.clearscreen = true;
    this.authenticationService.timedOut = false;
    this.authenticationService.unauthorizedCall = false;
    this.authenticationService.sessionExpired = false;
    this.authenticationService.clearAppMode();
    if (this.authenticationService.isAuthenticated()) {
      this.authenticationService.logout();
    }
    // set local variables from URL parameters
    this.bypassParam = this.route.snapshot.params.bypass;
    // Bypasses RDE login as directed by presence of login/:bypass
    if (this.bypassParam) {
      this.loginAsGuest();
    } else {
      // Otherwise, continue to login screen if not already authenticated
      if (!this.authType) {
        this.processAuthType();
      }
    }
  }
}
