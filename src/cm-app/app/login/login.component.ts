import { Component, inject, Injector, OnDestroy, OnInit, ViewEncapsulation, ChangeDetectionStrategy } from '@angular/core';
import { UntypedFormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, NavigationExtras, Router } from '@angular/router';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { DeviceDetectorService } from 'ngx-device-detector';
import { ToastrService } from 'ngx-toastr';
import { ModalResponseButton, Utilities } from 'src/cm-core/classes/utilities';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import {
  AuthResult,
  AuthService,
  EUMService,
  MidasAppMode,
  MidasAuthType,
  MidasPlusProduct,
  SecurityDefn,
  UserLoginStatus,
} from 'projects/cm-midas-api';
import { MidasUser } from 'src/cm-model/public-api';
import { AuthenticationService, LogoutReason } from 'src/cm-services/public-api';
import { iif, Observable, of, Subscription, throwError } from 'rxjs';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { catchError, filter, finalize, switchMap, take, tap } from 'rxjs/operators';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { ISymplFooterLink } from '@symplr-ux/alloy-components/dist/types/model/SymplFooterLink.model';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { MfaFlowService } from 'src/cm-services/core/mfa-flow.service';
import { ChangepasswordComponent } from '../changepassword/changepassword.component';
import { LinkMidasToADComponent } from '../link-midas-to-ad/link-midas-to-ad.component';
import { SubmitusernameComponent } from '../submitusername/submitusername.component';

/** ValidateEUMUser answers for an organization that is not set up in TCM, and the message to show for each */
const ORG_ERROR_MESSAGES = new Map<string, string>([
  [
    'User domain is not configured',
    'Your organization/user is not set up for this application. Contact your System Administrator.',
  ],
  [
    'Product is not configured',
    'Your organization/user is not set up for this application. Contact your System Administrator.',
  ],
]);

/** component declarator for the login control. */
@Component({
  standalone: false,
  // tslint:disable-next-line: component-selector
  selector: 'cm-app-login',
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  encapsulation: ViewEncapsulation.None,
})

/** Export class for Login Panel */
export class LoginComponent extends CleanUpComponent implements OnInit, OnDestroy {
  /** Back-end Server IP address */
  server: string = this.authenticationService?.Config?.DBServerName;
  /** Cache Namespace */
  namespace: string = this.authenticationService?.Config?.DBServerNameSpace;
  /** Version of CareManagement software */
  version: string = this.authenticationService?.Config?.AppVersion;
  /** Copyright */
  public copyright = Utilities.getCopyRightLabel;
  /** Flag indicating whether an error occurred during the login attempt */
  loginError = false;
  /** Flag indicating whether an error occurred during the login attempt for SSO login */
  loginErrorSSO = false;
  /** Flag indicating the SSO/EUM sign-in came back from the API with an error (the cause is only logged server-side) */
  ssoSignInError = false;
  /** Message shown when the EUM user's organization is not set up in TCM (domain/tenant or product); null when there is none */
  orgErrorMessage: string | null = null;
  /** Injector field (not a constructor parameter), so the LoginComponent subclasses need no change */
  private injector = inject(Injector);
  /** EUM client, resolved only when an EUM site signs in */
  private get eumService(): EUMService {
    return this.injector.get(EUMService);
  }
  /** Status of login attempt (success, account locked, account (almost) expired) */
  loginStatus: string;
  /** Object containing password parameters (min/max length, complexity, expiration) */
  passwordInfo: SecurityDefn;
  /** Object containing user preferences */
  midasUser: MidasUser;
  /** Object containing modal panel */
  bsModalRef: BsModalRef;
  /** Object containing fields for login form */
  loginForm = this.fb.group({
    inputStatus: [],
    username: [null, [Validators.required]],
    password: [null, [Validators.required]],
  });
  /** clearscreen is set to true upon login to ensure that the screen is hidden before routes are executed. */
  clearscreen = false;
  /** loadingPage set to true by default */
  loadingPage: boolean;
  /**
   * Namespace-wide lock-out (Display Jobs > "Lock out system", open question 9 in the
   * 18.37-SystemManager-DisplayJobs task). True once {@link checkSystemStatus} confirms the namespace
   * refuses new logins — the login form is never made interactable in that state, matching legacy
   * (`MainMDIForm.Login()` fails its first server round-trip before `frmLogin` is even constructed).
   */
  systemUnavailable = false;
  /** handle for modal panel */
  messageRef: BsModalRef;
  /** return url default */
  returnURL = '/home';
  /** primary route */
  primaryRoute = '';
  /** to control router value */
  canChangePrimaryRoute = true;
  /** the authentication type for the environment */
  authType: MidasAuthType;
  /** Error Message */
  errorMessage = '';
  /** Did nothing check */
  didNothing = false;
  /** expanded flag for switch portals */
  expanded = false;
  /** a secure token from CWUC /user call */
  private winUserToken: string;
  /** Boolean to tell system login is in process */
  loggingIn: boolean;
  /** Modal Closing Reference */
  closeModalReference: Subscription;
  /** Extra information passed via router */
  private extras: NavigationExtras;

  public cptCopyright$ = this.commonPropertiesService.getLoginCPTCopyrightNotice();

  SessionIndex: string;
  NameID: string;

  /** symplr Footer Links array */
  public symplFooterlinks: ISymplFooterLink[] = [
    {
      key: 'contact',
      text: 'Contact Us',
    },
  ];
  guestUser: boolean = false;
  token: string;
  notSSOLogin: boolean = false;
  /** True while an MFA modal is open � hides the login page and footer */
  mfaModalOpen = false;
  userID: string;

  /** Construct current instance
   * @param fb Form Builder
   * @param authenticationService Authentication Service
   * @param route Activated Route
   * @param router Router
   * @param toastr Toastr Service
   * @param modalService Modal Service
   * @param deviceService Device Detector Service - Used to determine if the user is on Windows
   * @param commonPropertiesService CommonPropertiesService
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
    public sessionStorage: SessionStorageService = new SessionStorageService(),
    private mfaFlowService: MfaFlowService
  ) {
    super();
    this.extras = this.router.getCurrentNavigation()?.extras;
    this.authenticationService.idle.stop();
  }

  /** Initialize current instance */
  ngOnInit() {
    this.loggingIn = false;
    this.clearscreen = true; // clear the screen we can't determine whethere to show the
    this.checkSystemStatus();
  }

  /**
   * Namespace-wide lock-out gate, checked before the login form is ever made interactable.
   *
   * Legacy's `MainMDIForm.Login()` makes its first server round-trip (`SiteParameterGet`) before
   * `frmLogin` is constructed or shown — if the namespace has logins disabled (Display Jobs > "Lock
   * out system"), that round-trip fails outright and the user never sees a login form at all
   * (SysMgr_4_SysMgt Utils.04.10.html: "Unable to start Midas: Midas system is unavailable"). This
   * mirrors that ordering: `GetSystemStatus` runs first, and only once it confirms the namespace is
   * open does the rest of the original login flow run.
   *
   * Fails closed on a transport/endpoint error, matching legacy: `SystemInfo.New()` swallows a
   * `SystemInfoGet` transport exception, but the very next line (`OKToStart()`) dereferences the
   * now-null server object and throws, aborting `Main_Load` before `Login()`/`frmLogin` is ever
   * reached — so a failed check blocks login in legacy too, not just an explicit "locked out" result.
   */
  protected checkSystemStatus(): void {
    this.subSink.sink = this.authservice.getSystemStatus().subscribe({
      next: (isLockedOut) => (isLockedOut ? this.showSystemUnavailableMessage() : this.onSystemAvailable()),
      error: () => this.showSystemUnavailableMessage(),
    });
  }

  /**
   * Blocking "Midas system is unavailable" modal, shared by {@link checkSystemStatus} (the
   * pre-login-form gate) and {@link processLogin}'s `AuthResult.SystemUnavailable` fallback (the
   * narrow race window where the namespace locks out between page load and submit).
   */
  protected showSystemUnavailableMessage(): void {
    this.systemUnavailable = true;
    this.openMessage(
      'Midas',
      `Unable to start Midas: Midas system is unavailable.<br/>Server = ${this.server}, Namespace = ${this.namespace}.`,
      MessageIcon.error,
      [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close }],
      true,
      () => (window.location.href = 'about:blank')
    );
  }

  /**
   * Runs once {@link checkSystemStatus} confirms the namespace accepts logins. Overridden by the
   * RDE and Focus (Unauthenticated) login components — which each have their own ngOnInit flow
   * instead of the base login form — so every entry point onto this shared LoginComponent gets
   * the same lock-out gate rather than only the CM login screen.
   */
  protected onSystemAvailable(): void {
    this.initLoginFlow();
  }

  /** The login flow as it ran before the namespace lock-out gate was added. */
  private initLoginFlow(): void {
    this.loginAsSSOUser();
    this.authenticationService.clearAppMode();
    // Close modals if there are any open. Do not continue past login page until it is complete.
    this.closeModalReference = this.closeAllModals().subscribe(() => {
      if (this.authenticationService.isAuthenticated()) {
        if (this.authenticationService.isGuestUser()) {
          this.authenticationService.logout();
        } else {
          const navigationArray = ['/home'];
          if (this.route.snapshot.paramMap.get('AccessGUID')) {
            navigationArray.push(this.route.snapshot.paramMap.get('AccessGUID'));
          }
          this.router.navigate(navigationArray);
        }
      }
      this.processAuthType();
    });
    this.authenticationService?.updateSideBarState();
  }

  loginAsSSOUser() {
    this.route.queryParams.subscribe((params) => {
      if (params) {
        // Parse the token from the params if it follows "token=value" format
        const queryparams = new URLSearchParams(params);
        this.token = queryparams.get('token');
        this.primaryRoute = queryparams.get('redirectURL') ?? this.returnURL;
        if (queryparams.has('ssoError')) {
          // The API sends a generic code only; the real cause is in the server log.
          this.ssoSignInError = true;
          this.sessionStorage.removeItem('ssoProvider');
        }
        if (this.token && this.sessionStorage.getItemAsString('ssoProvider') === 'eum') {
          // EUM returns only the token (no NameID/SessionIndex like SAML)
          localStorage.setItem('isLoggedInTab', 'y');
          this.sessionStorage.setItem('userType', 'ssouser');
        }
        if (queryparams.has('NameID')) {
          this.NameID = queryparams.get('NameID');
          localStorage.setItem('isLoggedInTab', 'y');
          this.sessionStorage.setItem('userType', 'ssouser');
          this.SessionIndex = queryparams.get('SessionIndex');
          const SLO = queryparams.get('SLO') ?? '0';
          this.sessionStorage.setItem('SLO', SLO);
          this.sessionStorage.setItem('NameID', this.NameID);
          this.sessionStorage.setItem('SessionIndex', this.SessionIndex);
        }
        if (this.token) {
          try {
            // Step 1: Decode the Base64 string
            this.authservice.getSamlResult(this.token).subscribe((value) => {
              const jsonString = atob(value?.payload);
              const authResult: AuthResult = JSON.parse(jsonString) as AuthResult;
              // Convert the LoginStatus number to the UserLoginStatus enum, if it exists
              if (authResult.LoginStatus !== undefined) {
                authResult.LoginStatus = UserLoginStatus[authResult.LoginStatus as keyof typeof UserLoginStatus];
              }
              this.authenticationService.setUserToken(authResult);
              this.processLogin(authResult);
            });
          } catch (error) {
            console.error('Error decoding or parsing JSON:', error);
          }
        }
      }
    });
  }

  /** True when the site signs users in through an identity provider (SAML SSO or EUM) instead of a password only */
  public isSsoLike(): boolean {
    return this.authType === 'SSO' || this.authType === 'EUM';
  }

  public disableSSOLogin(): boolean {
    if (!this.isSsoLike()) {
      return false;
    } else {
      if (this.loginForm?.value?.username || this.notSSOLogin) {
        return false;
      } else {
        return true;
      }
    }
  }

  /** Destroy method clears anything that needs to go away when the page closes */
  ngOnDestroy() {
    if (this.bsModalRef) {
      this.bsModalRef.hide();
    }
    if (this.messageRef) {
      this.messageRef.hide();
    }

    if (this.closeModalReference) {
      this.closeModalReference.unsubscribe();
    }
    super.ngOnDestroy();
  }

  /** Handles footer link navigation */
  footerLinkClicked(customEvent): void {
    let url = 'http://www.symplr.com';
    if (customEvent.detail === 'contact') {
      url = url + '/customer-support';
    }
    window.open(url, '_blank');
  }

  /** processAuthType retrieves authType and then does some stuff */
  public processAuthType(): void {
    let reason: LogoutReason = LogoutReason[this.extras?.state?.reason as string];
    this.subSink.sink = this.authenticationService
      .getAuthType()
      .pipe(
        take(1),
        switchMap((response) => this.authWithCurrentWindowsUserToken(response, reason))
      )
      .subscribe(
        () => {},
        () => {
          this.clearscreen = false;
        }
      );
  }

  /**
   * authWithCurrentWindowsUserToken
   * @param response - api response of authenticationService.getAuthType
   * @param reason - LogoutReason
   * @returns - observable of api call to backend or blank observable
   */
  private authWithCurrentWindowsUserToken(response, reason: LogoutReason): Observable<unknown> {
    this.authType = response;
    this.winUserToken = '';
    // Active Directory Login or Current Windows User Credentials
    //  Exclude FOCUS (Unauthenticated) from AD and CWUC Network Authentication
    if ((this.authType === 'AD' || this.authType === 'CWUC') && !this.authenticationService.isAppModeFOCUSRDE()) {
      // TFS 304281 (Exclude RDE from CWUC Network Authentication)
      if (
        this.authType === 'CWUC' &&
        !this.authenticationService.isAppModeRDE() &&
        !this.authenticationService.timedOut &&
        !this.authenticationService.unauthorizedCall &&
        (reason === LogoutReason.CodeFlow || reason === undefined)
      ) {
        this.clearscreen = true;
        return this.authenticationService
          .getCurrentWindowsUserToken()
          .pipe(switchMap((userToken) => this.loginWithCurrentWindowsUserToken(userToken)));
      }
    }
    this.clearscreen = false;
    return of(null);
  }

  /**
   * loginWithCurrentWindowsUserToken
   * @param userToken - token
   * @returns - observable of api call to loginWithCurrentWindowsUserToken or a blank observable
   */
  private loginWithCurrentWindowsUserToken(userToken: string): Observable<unknown> {
    if (userToken) {
      return this.authenticationService.loginWithCurrentWindowsUserToken(userToken).pipe(
        take(1),
        tap((result) => this.actionsAfterloginWithCurrentWindowsUserToken(result, userToken)),
        catchError((error) => {
          console.error(`this.authenticationService.loginCurrentWindowsUser() failed: ${error?.message}`);
          console.error(error);
          return throwError(error);
        })
      );
    } else {
      this.clearscreen = false;
    }
    return of(null);
  }

  /**
   * actionsAfterloginWithCurrentWindowsUserToken
   * @param result - api response of authenticationService.loginWithCurrentWindowsUserToken
   * @param userToken - token
   */
  private actionsAfterloginWithCurrentWindowsUserToken(result: AuthResult, userToken: string): void {
    if (result.Token) {
      this.authenticationService.setUserToken(result);
    }
    // its a little out of place but we need to remember original token, so we can pass it into linking account call if user wants it,
    if (result.LoginStatus === UserLoginStatus.NoMatch) {
      this.winUserToken = userToken;
    }
    this.processLogin(result);
  }

  /** Login user and handle all of the complex verification logic that occurs. */
  public login(appMode: MidasAppMode = MidasAppMode.CM): void {
    this.clearLoginErrors();
    if (this.guestUser || !this.isSsoLike()) {
      this.loggingIn = true;
      this.loginUserWithPassword(this.loginForm.value?.username, this.loginForm.value?.password, appMode).finally(
        () => {
          this.loggingIn = false;
        }
      );
      this.guestUser = false;
    } else {
      const fullUrl = window?.location?.href;
      const baseUrl = fullUrl?.split('?')[0];
      if (this.loginForm?.value?.username) {
        const isEum = this.authType === 'EUM';
        const username = this.loginForm.value.username;
        // EUM sites use the EUM controller; SAML sites keep the existing call. Both answer in the same shape.
        const validateUser$ = isEum
          ? this.eumService.validateEUMUser(username, this.returnURL, baseUrl, MidasPlusProduct.CareMgmt, appMode)
          : this.authservice.validateSSOUser(username, this.returnURL, baseUrl, MidasPlusProduct.CareMgmt, appMode);
        validateUser$.subscribe({
          next: (response) => {
            if (response === 'Valid' || response === 'SSO is not Configured') {
              this.notSSOLogin = true;
              this.sessionStorage.setItem('userType', 'cmuser');
              this.sessionStorage.removeItem('NameID');
              this.sessionStorage.removeItem('ssoProvider');
              if (this.loginForm?.value?.password) {
                this.loggingIn = true;
                this.loginUserWithPassword(
                  this.loginForm.value?.username,
                  this.loginForm.value?.password,
                  appMode
                ).finally(() => {
                  this.loggingIn = false;
                });
              }
            } else if (ORG_ERROR_MESSAGES.has(response)) {
              this.orgErrorMessage = ORG_ERROR_MESSAGES.get(response);
            } else if (!response?.url) {
              // e.g. "LoginID is Null": do not navigate to "undefined"
              this.loginErrorSSO = true;
            } else {
              if (this.returnURL === '/home') {
                localStorage.setItem('isCMLogin', 'y');
              }
              if (this.returnURL === '/rde/home') {
                localStorage.setItem('isRDELogin', 'y');
              }
              // EUM users have no NameID, so remember how they signed in to pick the right logout later.
              this.sessionStorage.setItem('ssoProvider', isEum ? 'eum' : 'saml');
              this.sessionStorage.setItem('signonurl', response.url);
              window.location.href = response.url;
            }
          },
          // The API answers 400 with no detail (the cause is logged server-side), so show the generic sign-in error.
          error: () => {
            this.ssoSignInError = true;
          }
        });
      }
    }
  }

  /** Clears every login error flag (password and SSO) so only the result of the new attempt is shown */
  private clearLoginErrors(): void {
    this.loginError = false;
    this.loginErrorSSO = false;
    this.ssoSignInError = false;
    this.orgErrorMessage = null;
  }

  /** function for logging in as guest using default RDE or FOCUS user/password */
  public loginAsGuest(): void {
    this.guestUser = true;
    this.sessionStorage.removeItem('NameID');
    if (this.authenticationService.isAppModeRDE()) {
      this.login(MidasAppMode.RDE);
    } else {
      this.login(MidasAppMode.FOCUSRDE);
    }
  }

  /** Validate user's password
   * @param username is the username for the user
   * @param password is the user's password
   */
  private async loginUserWithPassword(username: string, password: string, appMode: MidasAppMode): Promise<void> {
    this.processLogin(await this.authenticationService.userLogin(username, password, appMode, false));
  }

  /** Processes the login response
   * @param loginResult: the response from the login request
   */
  private processLogin(loginResult: AuthResult): void {
    // Namespace-wide lock-out (Display Jobs > "Lock out system", open question 9 in the
    // 18.37-SystemManager-DisplayJobs task) is gated earlier, in checkSystemStatus() before the login
    // form is even interactable — matching legacy's check-before-login-form ordering. This is a
    // narrow race-window fallback only (namespace locked out between page load and submit), reusing
    // the same AuthResult.SystemUnavailable flag Login() already sets.
    if (loginResult.SystemUnavailable) {
      this.loginStatus = 'Failed';
      this.loginError = false;
      this.showSystemUnavailableMessage();
      return;
    }

    switch (loginResult.LoginStatus) {
      case 'OK': {
        this.loginError = false;
        this.loadAuthenticatedUser(loginResult.User as MidasUser);
        break;
      }
      case 'Failed': {
        this.loginStatus = 'Failed';
        this.loginError = true;
        break;
      }
      case 'LockedOut': {
        this.loginStatus = 'Failed';
        this.loginError = false;
        this.openMessage(
          'Account Locked',
          'Your account is locked.<br/>Contact your System Manager for Assistance.',
          MessageIcon.error,
          [{ text: 'Close', value: 'Close', buttonType: MessageButtonType.primary, action: MessageAction.close }]
        );
        break;
      }
      case 'ExpiredOKToLogin': {
        this.loginError = false;
        this.authenticationService.setUser(loginResult.User as MidasUser);
        this.hideMenuUntilPasswordPromptAnswered();

        const howOften =
          loginResult.User.GraceLoginsRemaining === 1
            ? 'one more time'
            : loginResult.User.GraceLoginsRemaining + ' more times';
        this.openMessage(
          'Password About to Expire.',
          'You can log in ' + howOften + ' before your<br/>password expires.',
          MessageIcon.warning,
          [
            {
              text: 'Continue to Site',
              value: 'Continue',
              buttonType: MessageButtonType.secondary,
              action: MessageAction.save,
            },
            {
              text: 'Change Password',
              value: 'chpwok',
              buttonType: MessageButtonType.primary,
              action: MessageAction.save,
            },
          ],
          false
        );
        break;
      }
      case 'ExpiredMustChangePassword': {
        this.loginStatus = 'Failed';
        this.loginError = false;
        this.openMessage('Expired Password', 'Your password has expired and must be changed.', MessageIcon.warning, [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Change Password', value: 'chpw', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ]);
        break;
      }
      case 'NoMatch': {
        this.openLinkMidasAccount();
        break;
      }
      case 'ProceedToMFARegistrationForNonSSO': {
        this.loginError = false;
        this.mfaModalOpen = true;
        this.subSink.sink = this.mfaFlowService.runRegistration(loginResult, this.loginForm.value?.username ?? '')
          .pipe(finalize(() => { this.mfaModalOpen = false; }))
          .subscribe((authResult) => {
            if (!authResult) { return; }
            if (authResult.LoginStatusMFA === UserLoginStatus.OK) {
              this.loadAuthenticatedUser(authResult.User as MidasUser);
            } else if (authResult.LoginStatusMFA === UserLoginStatus.ExpiredOKToLogin) {
              this.authenticationService.setUser(authResult.User as MidasUser);
              this.hideMenuUntilPasswordPromptAnswered();
              const howOften = authResult.User.GraceLoginsRemaining === 1
                ? 'one more time'
                : authResult.User.GraceLoginsRemaining + ' more times';
              this.openMessage(
                'Password About to Expire.',
                'You can log in ' + howOften + ' before your<br/>password expires.',
                MessageIcon.warning,
                [
                  { text: 'Continue to Site', value: 'Continue', buttonType: MessageButtonType.secondary, action: MessageAction.save },
                  { text: 'Change Password', value: 'chpwok', buttonType: MessageButtonType.primary, action: MessageAction.save },
                ],
                false
              );
            } else if (authResult.LoginStatusMFA === UserLoginStatus.ExpiredMustChangePassword) {
              this.authenticationService.setUser(authResult.User as MidasUser);
              this.loginStatus = 'Failed';
              this.loginError = false;
              this.openMessage('Expired Password', 'Your password has expired and must be changed.', MessageIcon.warning, [
                { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
                { text: 'Change Password', value: 'chpw', buttonType: MessageButtonType.primary, action: MessageAction.save },
              ]);
            }
          });
        break;
      }
      case 'ProceedToMFAForNonSSO': {
        this.loginError = false;
        this.mfaModalOpen = true;
        this.subSink.sink = this.mfaFlowService.run(loginResult)
          .pipe(finalize(() => { this.mfaModalOpen = false; }))
          .subscribe((authResult) => {
            if (!authResult) { return; }
            if (authResult.LoginStatusMFA === UserLoginStatus.OK) {
              this.loadAuthenticatedUser(authResult.User as MidasUser);
            } else if (authResult.LoginStatusMFA === UserLoginStatus.ExpiredOKToLogin) {
              this.authenticationService.setUser(authResult.User as MidasUser);
              this.hideMenuUntilPasswordPromptAnswered();
              const howOften = authResult.User.GraceLoginsRemaining === 1
                ? 'one more time'
                : authResult.User.GraceLoginsRemaining + ' more times';
              this.openMessage(
                'Password About to Expire.',
                'You can log in ' + howOften + ' before your<br/>password expires.',
                MessageIcon.warning,
                [
                  { text: 'Continue to Site', value: 'Continue', buttonType: MessageButtonType.secondary, action: MessageAction.save },
                  { text: 'Change Password', value: 'chpwok', buttonType: MessageButtonType.primary, action: MessageAction.save },
                ],
                false
              );
            } else if (authResult.LoginStatusMFA === UserLoginStatus.ExpiredMustChangePassword) {
              this.authenticationService.setUser(authResult.User as MidasUser);
              this.loginStatus = 'Failed';
              this.loginError = false;
              this.openMessage('Expired Password', 'Your password has expired and must be changed.', MessageIcon.warning, [
                { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
                { text: 'Change Password', value: 'chpw', buttonType: MessageButtonType.primary, action: MessageAction.save },
              ]);
            }
          });
        break;
      }
      default: {
        this.loginStatus = 'Other';
        this.loginError = true;
        break;
      }
    }
  }

  public resetPassword() {
    const modalOptions = Utilities.getModalOptions<SubmitusernameComponent>(
      {},
      'message-dialog submit-username-dialog'
    );
    modalOptions.ignoreBackdropClick = true;
    this.messageRef = this.modalService.show(SubmitusernameComponent, modalOptions);
  }

  /** Loads a user and redirects to the home page
   * @param user the Midas User
   */
  private loadAuthenticatedUser(user: MidasUser): void {
    this.authenticationService.setUser(user);
    this.authenticationService.loggedIn = true;
    this.authenticationService.setIdleParameters();
    this.authenticationService.configureKeepAlive();
    this.authenticationService.updateSideBarState();

    let destination = '/home';
    if (this.route.snapshot.paramMap.get('AccessGUID')) {
      this.router.navigate([destination, this.route.snapshot.paramMap.get('AccessGUID')]);
    } else {
      this.subSink.sink = this.route.queryParams.subscribe((params) => {
        if (
          user.Preferences?.WorklistStartup &&
          this.authenticationService.hasFunctionOrWorklistFunctionSecurity('STW', true) &&
          this.primaryRoute === '/home'
        ) {
          this.primaryRoute = '/worklist';
          destination = '/worklist';
        }
        if (this.canChangePrimaryRoute && !this.isSsoLike()) {
          this.primaryRoute = destination;
        }
        this.returnURL = params.returnUrl ? params.returnUrl : this.primaryRoute;
        this.clearscreen = true;
        this.router.navigate([this.returnURL]);
      });
    }
  }

  /** The MFA flow marks the user as logged in before the 'Password About to Expire' prompt is shown,
   * which renders the app header. Un-flag it here; loadAuthenticatedUser() sets it again once the user responds.
   */
  private hideMenuUntilPasswordPromptAnswered(): void {
    this.authenticationService.loggedIn = false;
  }

  /** Load User Information
   */
  private loadUser(): void {
    // Load Validated User
    this.subSink.sink = this.authenticationService.loadUser().subscribe(
      (response) => {
        if (response) {
          this.loadAuthenticatedUser(response as MidasUser);
        } else {
          this.loginError = true;
          this.loginStatus = 'LoadError';
          console.error('Login Error: ');
        }
      },
      (err) => {
        this.errorMessage = err;
        console.log(err);
      },
      () => {}
    );
  }

  /** Open message box with info about login status
   * @param titleText is the text for the title of the box
   * @param messageText is the message text for the box
   * @param iconType is the type of icon (success, info, warning or error)
   * @param buttons is the JSON object for the buttons on the message form.
   * @param dismissible false forces the user to click a button (no Escape or backdrop dismissal)
   * @param onDismiss runs when the box is closed without a save action
   */
  private openMessage(
    titleText: string,
    messageText: string,
    iconType: MessageIcon,
    buttons: ModalResponseButton[],
    dismissible = true,
    onDismiss?: () => void
  ): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: titleText,
        message: messageText,
        icon: iconType,
        responseButtons: buttons,
      },
      'message-dialog'
    );
    if (!dismissible) {
      // Escape / backdrop click would skip the response handler below, so the user must pick a button
      modalOptions.keyboard = false;
      modalOptions.ignoreBackdropClick = true;
    }
    this.messageRef = this.modalService.show(MessageComponent, modalOptions);

    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      if (this.messageRef.content.formclosed) {
        finishedSubscriber.unsubscribe();
        // Only form save actions are:
        //  1. Change Password (required, if 'expired' otherwise grace logins)
        //  2. Continue (optional for grace logins)
        if (this.messageRef.content.formsaved) {
          if (this.messageRef.content.value === 'chpw' || this.messageRef.content.value === 'chpwok') {
            this.openChangePassword(this.messageRef.content.value);
          } else if (this.messageRef.content.value === 'Continue') {
            this.loadUser();
          }
        } else {
          onDismiss?.();
        }
      }
    });
  }

  /** Open modal panel to change password
   * @param method - string: Determines what kind of change password context is acceptable
   */
  private openChangePassword(method: string): void {
    const modalOptions = Utilities.getModalOptions<ChangepasswordComponent>(
      {
        title: 'Change Password - ' + this.loginForm.controls.username.value,
        username: this.loginForm.controls.username.value,
      },
      'change-password-modal'
    );
    this.bsModalRef = this.modalService.show(ChangepasswordComponent, modalOptions);

    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      if (this.bsModalRef.content.formClosed) {
        finishedSubscriber.unsubscribe();
        if (method === 'chpwok') {
          this.loadUser();
        }
        if (method === 'chpw' && this.bsModalRef.content.formSaved) {
          this.loadUser();
        }
      }
    });
  }

  /** Open Link Midas Account to Active Directory */
  private openLinkMidasAccount(): void {
    const modalOptions = Utilities.getModalOptions<LinkMidasToADComponent>(
      {
        title: 'Midas Account Login',
      },
      'login-ad-link'
    );
    this.bsModalRef = this.modalService.show(LinkMidasToADComponent, modalOptions);

    this.subSink.sink = this.modalService.onHidden
      .pipe(
        filter(() => (this.bsModalRef.content.formClosed ? true : false)),
        switchMap(() => {
          if (this.bsModalRef.content.loginStatus === 'Success') {
            return this.registerUser();
          } else {
            this.bsModalRef.hide();
          }
          return of(null);
        }),
        take(1)
      )
      .subscribe();
  }

  /**registerUser - register AD/CWUC user*/
  private registerUser(): Observable<AuthResult> {
    return iif(
      () => (this.winUserToken ? true : false),
      this.authenticationService
        .registerCWUCUser(this.winUserToken, this.bsModalRef.content.username, this.bsModalRef.content.password)
        .pipe(tap((response) => this.actionsAfterRegisteringCWUCUser(response))),
      this.authenticationService
        .registerADUser(
          this.loginForm.controls.username.value,
          this.loginForm.controls.password.value,
          this.bsModalRef.content.username,
          this.bsModalRef.content.password
        )
        .pipe(tap((response) => this.actionAfterRegisteringADUser(response)))
    ).pipe(
      catchError((err) => {
        this.loginError = true;
        this.loginStatus = err;
        this.bsModalRef.hide();
        return throwError(err);
      })
    );
  }

  /**perform actions After Registering ADUser */
  private actionAfterRegisteringADUser(response: AuthResult): void {
    if (response?.User) {
      this.authenticationService.setUserToken(response);
      this.loadAuthenticatedUser(response.User as MidasUser);
    } else {
      this.loginError = true;
      this.loginStatus = 'Error mapping AD user';
      this.bsModalRef.hide();
    }
  }

  /**perform actions After Registering CWUCUser */
  private actionsAfterRegisteringCWUCUser(response: AuthResult): void {
    if (response?.User) {
      this.loadAuthenticatedUser(response.User as MidasUser);
    } else {
      this.loginError = true;
      this.loginStatus = 'Error mapping AD user';
      this.bsModalRef.hide();
    }
  }

  /** Determine whether LDAP authentication is configured
   * @return boolean - true if LDAP is configured
   */
  public isADConfigured(): boolean {
    return this.authType === 'AD' || this.authType === 'CWUC';
  }

  /** Get Body Height */
  getBodyHeight() {
    return document.documentElement.clientHeight;
  }

  public getImageTop(): number {
    if (document.documentElement.clientHeight > document.documentElement.clientWidth) {
      return this.getBodyHeight() * 0.15;
    } else {
      return this.getBodyHeight() * 0.07;
    }
  }

  /** Gets the Height of the bottom image in relation to the screen height */
  getBtmImgHeight() {
    if (document.documentElement.clientHeight > document.documentElement.clientWidth) {
      return this.getBodyHeight() - 600;
    } else {
      return Math.max(this.getBodyHeight() - 400, 500);
    }
  }

  /** Open RDE Login */
  openRDE() {
    this.router.navigate(['/rde/login']);
  }

  /** Open Care Management Login */
  openCM() {
    this.router.navigate(['/login']);
  }

  /** Open Focus (Unauthenticated) */
  openFocus() {
    this.router.navigate(['/focus']);
  }

  /** Set Expanded for the switch portal dropdown */
  setExpanded() {
    this.expanded = !this.expanded;
  }

  /** Close all modals */
  closeAllModals(): Observable<boolean> {
    for (let i = 1; i <= this.modalService.getModalsCount(); i++) {
      this.modalService.hide(i);
    }
    return of(true);
  }

  /** The sign-in validation error to display (username, generic or organization), or null when there is none */
  public ssoErrorMessage(): string | null {
    if (this.loginErrorSSO) {
      return 'Your username is incorrect. Try again or contact your System Administrator.';
    }
    if (this.ssoSignInError) {
      return 'Sign-in failed. Try again or contact your System Administrator.';
    }
    return this.orgErrorMessage || null;
  }

  public anyError(): boolean {
    return (
      this.loginError ||
      this.authenticationService.timedOut ||
      this.authenticationService.sessionExpired ||
      this.authenticationService.unauthorizedCall
    );
  }

  /** returns sanitized Branding Markup after replacing encoded quotes
   * @returns SafeHtml
   */
  public getBrandingMarkup(): SafeHtml {
    const markup = this.authenticationService?.Config?.BrandingMarkup.replace(/'/gi, '"');
    // trust html since this is NOT user-entered
    // this.santizer.sanitize(SecurityContext.HTML,markup) method was removing some content and rendering styles invalid.
    return this.sanitizer.bypassSecurityTrustHtml(markup);
  }
}
