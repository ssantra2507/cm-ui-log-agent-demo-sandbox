import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { UntypedFormBuilder, Validators } from '@angular/forms';
import { DomSanitizer } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { DeviceDetectorService } from 'ngx-device-detector';
import { ToastrService } from 'ngx-toastr';
import { AuthService, FocusDefnCriteriaOrigin, FocusDefnType, MidasAppMode, UserFormForm } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { RdeService } from 'src/cm-services/core/rde.service';
import { AuthenticationService, CoreService } from 'src/cm-services/public-api';
import { MfaFlowService } from 'src/cm-services/core/mfa-flow.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { LoginComponent } from '../../../login/login.component';

/** Focus (Unauthenticated) Login Component */
@Component({
  standalone: false,
  selector: 'app-cm-app-focus-unauth-login',
  templateUrl: './focus-unauth-login.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./focus-unauth-login.component.scss', '../../../login/login.component.scss'],
})
export class FocusUnauthLoginComponent extends LoginComponent implements OnInit {
  /** User Focus Permissions Filter Parameter */
  userFocusPermissions = 'E,P,PR';
  /** Object containing fields for login form */
  focusForm = this.fb.group({
    Focus: ['', [Validators.required, this.customValidators.dictionaryRequiredValidator()]],
  });

  /** form item object */
  private formItem: UserFormForm;
  public tokenReady = false;

  public cptCopyright$ = this.commonPropertiesService.getLoginCPTCopyrightNotice();
  /** CopyRight */
  public copyright = Utilities.getCopyRightLabel;
  /**
   * Creates an instance of rde login component.
   * @param fb is the instance of FormBuilder
   * @param route is the instance of ActivatedRoute
   * @param router is the instance of Router
   * @param toastr is the instance of ToastrSerice
   * @param modalService is the instance BsModalService
   * @param deviceService is the device detector service to see if a user is on a Windows machine
   * @param authenticationService is the instance of AuthenticationService
   * @param customValidators - CMValidators, Custom Validation class for Care Management
   * @param rdeService - RdeService used for REST calls and core functionality
   * @param helpService is the instance of Help Service.
   * @param commonPropertiesService is the instance of CommonPropertiesService Service.
   * @param sanitizer is the DOM Sanitizer service
   */
  constructor(
    public fb: UntypedFormBuilder,
    public route: ActivatedRoute,
    public router: Router,
    public toastr: ToastrService,
    public modalService: BsModalService,
    public deviceService: DeviceDetectorService,
    public authenticationService: AuthenticationService,
    protected customValidators: CMValidators,
    public rdeService: RdeService,
    protected helpService: HelpService,
    private coreService: CoreService,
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
    this.returnURL = '/focus/home';
    this.primaryRoute = this.returnURL;
    this.canChangePrimaryRoute = false;
  }

  /** on init */
  ngOnInit() {
    this.checkSystemStatus();
  }

  /** Focus (Unauthenticated) login flow, run only once the namespace lock-out gate confirms Midas is available. */
  protected onSystemAvailable(): void {
    this.authenticationService.timedOut = false;
    this.authenticationService.unauthorizedCall = false;
    this.authenticationService.sessionExpired = false;
    this.sessionStorage.removeItem('NameID');
    this.authenticationService.logout();
    // set local variables from URL parameters
    this.authenticationService.showSwitchSitesMenu = this.route.snapshot.queryParamMap.get('menu') ? false : true;
    // Update Focus Permissions based on 'FOCUSRDE' user oid
    this.updateUserFocusPermissions();
  }

  /** Update focus lookup permissions filter based on username */
  private updateUserFocusPermissions(): void {
    this.authenticationService
      .userLogin('', '', MidasAppMode.FOCUSRDE)
      .then((login) => {
        this.userFocusPermissions = this.userFocusPermissions + ',^' + login?.User?.OID + '^FNA';
        this.authenticationService.loggedIn = false;
        this.tokenReady = true;
      })
      .catch(() => {
        this.tokenReady = true;
      });
  }

  /** Login to Focus (Unauthenticated) */
  public loginFocusUnauth(): void {
    const formOID = this.focusForm.value.Focus.OID;
    // reset selected patient incase user reached this through logout redirect
    this.rdeService.selectedPatient = null;
    // Get Form Item based on Focus OID
    this.subSink.sink = this.coreService
      .requestUserFormGet({ FormOID: formOID, BasicInfoOnly: true })
      .subscribe((formData) => {
        this.formItem = formData;
        // URL based on Origin & Type
        if (this.formItem.Origin === FocusDefnCriteriaOrigin.Focus && this.returnURL === '/focus/home') {
          this.returnURL =
            this.formItem.Type === FocusDefnType.Process
              ? '/focus/forms/' + formData.OID
              : this.returnURL + '/' + formData.OID;
          this.primaryRoute = this.returnURL;
          this.loginAsGuest();
        } else {
          this.focusForm.setValue({ Focus: '' });
        }
      });
  }

  /**
   * Loads Help Documentation
   */
  loadHelpDocument() {
    this.helpService.loadHelpDocument('Lookup_FocusLookup');
  }
}
