import { HttpClient, HttpHeaders, HttpRequest } from '@angular/common/http';
import { EventEmitter, inject, Injectable, Injector, Output } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { DEFAULT_INTERRUPTSOURCES, Idle } from '@ng-idle/core';
import { Keepalive } from '@ng-idle/keepalive';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import {
  AuthResult,
  AuthService,
  EmailHyperlinkNavigation,
  EnvironmentType,
  EUMService,
  FocusDefnType,
  MidasAppMode,
  MidasAuthType,
  MidasFunctions,
  MidasPlusProduct,
  PasswordChangeResult,
  SecurityDefn,
  User,
  UserLoginStatus,
} from 'projects/cm-midas-api';
import { BehaviorSubject, Observable, lastValueFrom, of } from 'rxjs';
import { catchError, switchMap, take, timeout } from 'rxjs/operators';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageAction, MessageButtonType, MessageComponent } from 'src/cm-core/modal/message/message.component';
import { CareManagementFunctions, CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { MidasUser } from 'src/cm-model/public-api';
import { IndexDbService } from 'src/cm-form-definition/form-definition/formdefinition/service/index-db.service';
import { OpenitemsService } from '../app/openitems.service';
import { CoreService } from '../core/core.service';
import { AccessLogRowsService } from './accesslog-rows.service';
import { CommonPropertiesService } from './common-properties.service';
import { EnvironmentService, UIUXEnvironmentConfigurationExtended } from './environment.service';
import { LocalStorageService } from './local-storage.service';
import { SessionStorageService } from './session-storage.service';
import { ToastNotificationService } from './toast-notification.service';

/** AB#1778958: the longest a user logout waits for the open pages' access-log exits to be sent before ending the
 * session anyway (ms). */
const ACCESS_LOG_CLOSE_WAIT_MS = 3000;

export enum LogoutReason {
  Manual,
  Timeout,
  Unauthorized,
  SessionExpired,
  CodeFlow,
}

/** injectable declaration for the authentication service */
@Injectable({
  providedIn: 'root',
})
/** Authentication Service manages user authentication and user preferences.
 * This service will connect to services which reside on the Cache server and are prefixed with /authentication
 * some data for the user is stored in the session and is retrieved by different components to
 * enable restricting the user's view based on user security parameters.
 */
export class AuthenticationService {
  /** Broadcast logout event  */
  @Output() logoutEvent = new EventEmitter();
  /** Injector used to resolve the EUM client only when an EUM user logs out */
  private injector = inject(Injector);
  /** EUM client, used to build the EUM Logout URL for EUM sign-in users */
  private get eumService(): EUMService {
    return this.injector.get(EUMService);
  }
  /**
   * AB#1780622. Broadcast once per session when {@link cacheSiteAuthType} resolves, for anything that
   * rendered before that HTTP round trip finished and read {@link isSiteSSO} too early — the sidebar's
   * Favorites list in particular, which builds on shell init rather than on a user action, so there is
   * no later synchronous read to fall back on the way a user-triggered Add-Favorite/dictionary search
   * has.
   */
  @Output() siteAuthTypeResolved = new EventEmitter<void>();
  /** midasUser is the currently logged in user.  This is saved at the session level for frequent use */
  private midasUser: MidasUser;
  /**
   * AB#1780622. The site's auth mode, cached once per session so a synchronous caller — anything
   * filtering a list, not just a template binding — can read it without an HTTP round trip. Populated
   * by {@link cacheSiteAuthType} from {@link setUserToken}, the one hook every login path (standard,
   * AD/CWUC, and SSO) already funnels through, so it is warm before any post-login UI (sidebar,
   * Favorites, menus) ever renders. `null` until then; {@link isSiteSSO} treats that as "not SSO"
   * (fail open to visible, never fail closed to hidden on an unresolved/failed check).
   */
  private siteAuthType: MidasAuthType | null = null;
  /** loggedIn is a boolean flag which determines if the user is currently logged in */
  public loggedIn = false;
  /** Flag that indicates whether sidebar is visible or not */
  private sideBarState?: boolean = null;
  /** Toggle Swith Sites Menu */
  public showSwitchSitesMenu = true;
  /** Integration Status */
  private integrationStatus = new BehaviorSubject<string>('');
  /** Integration observable */
  readonly integrationStatus$ = this.integrationStatus.asObservable();
  /** Integration Status */
  private integrationToken = new BehaviorSubject<string>('');
  /** Integration observable */
  readonly integrationToken$ = this.integrationToken.asObservable();
  /** Loging Out Property */
  loggingOut = false;
  /** `sessionStorage` key for whether Emergency Access is currently active (AB#1778217). There is no
   * readback flag on the `User` DTO, so this is tracked client-side — `sessionStorage` rather than a plain
   * field so the Account settings button label survives a browser refresh (a fresh `AuthenticationService`
   * instance), not just a modal reopen. Cleared automatically on logout by `CMCleanup`'s
   * `sessionStorage.clear()`, so a new login never inherits a stale previous session's flag. */
  private readonly emergencyAccessStorageKey = 'EmergencyAccessActive';
  /** Emergency Access state change observable (Task G, AB#1778217). Emits when EA activates (true) or ends
   * (false). Consumed by User Definition to reload the record so session-merged roles/privacy profile appear. */
  private emergencyAccessState = new BehaviorSubject<boolean>(false);
  /** Observable for Emergency Access state changes */
  readonly emergencyAccessState$ = this.emergencyAccessState.asObservable();
  /** True while the pre-logout Emergency Access end call is in flight. */
  private emergencyAccessRevokePending = false;
  /** Upper bound on how long logout waits for the Emergency Access end call. */
  private readonly emergencyAccessRevokeTimeoutMs = 5000;
  /** Care Management class for database references */
  cmFunctions: CareManagementFunctions;
  /** Timed Out Property */
  public timedOut = false;
  /** Midas session expired */
  public sessionExpired = false;
  /** Set to true if we got API call with 404 response */
  public unauthorizedCall = false;
  public logoutReason: LogoutReason;
  public sideBarVisibilityChanged: EventEmitter<boolean> = new EventEmitter<boolean>();
  /** Amount of time warning modal will be displayed before user is logged out for inactivity */
  idleTimeoutWarning = 60;
  /** Object containing idel modal panel */
  idleModalRef: BsModalRef;
  /** Open administrator-message modal, if any — keeps a repeated keep-alive message from stacking modals */
  sessionMessageModalRef: BsModalRef;
  /** GUI TIMEOUT CLOSE FORMS Site Parameter Value */
  idleCloseForms: boolean;
  /** Site Parameter urlData */
  private urlData: string;
  /** AB#1778958: closes the open pages' access-log rows on logout - resolved when first used (through the injector
   * this service already holds), so it adds no construction-time dependency */
  private get accessLogRows(): AccessLogRowsService {
    return this.injector.get(AccessLogRowsService);
  }
  samlResultNameSessionID = new BehaviorSubject({ NameID: '', SessionIndex: '' });
  /** Integration observable */
  samlResultNameSessionID$ = this.samlResultNameSessionID.asObservable();

  resetPasswordToken: string = null;
  url: boolean;
  saml: string;
  nameId: string;
  sessionIndex: string;
  isContainNameID: string;

  /** Authentication Service constructor
   * @param http is the http service
   * @param router is the routing service for the application
   * @param openItemsServices manages the open items toolbar
   * @param idle manages the idle timeout
   * @param KeepAlive is the keepalive service whcih manages ensuring that the Care Management session does not expire
   * @param modalService is the Bootstrap Modal Service used to open modal dialogs
   * @param toastr is the toastr service
   * @param coreService - CoreService, used to access Cache backend through REST.
   * @param authService - Authorization Service, .Net middle tier generated class
   * @param commonProperties is the instance of CommonPropertiesService
   */
  constructor(
    private http: HttpClient,
    private router: Router,
    private openItemsService: OpenitemsService,
    public idle: Idle,
    private keepAlive: Keepalive,
    public modalService: BsModalService,
    public toastr: ToastrService,
    public coreService: CoreService,
    private authService: AuthService,
    private environmentService: EnvironmentService,
    private sessionStorage: SessionStorageService,
    private commonProperties: CommonPropertiesService,
    private localStorage: LocalStorageService,
    private titleService: Title,
    private indexDBService: IndexDbService,
    private toastService: ToastNotificationService
  ) {
    // Populate the cmFunctions property with the Care Management function list
    this.cmFunctions = new CareManagementFunctions();

    // Task G (AB#1778217): Initialize EA state observable with current state from sessionStorage
    // so subscriptions get the correct initial value (handles opening User Definition when EA is already active)
    const currentEAState = this.sessionStorage.getItemAsValue<boolean>(this.emergencyAccessStorageKey, false);
    this.emergencyAccessState.next(currentEAState);

    // Configure Idle (GUI Auto-Logout)
    idle.setTimeout(this.idleTimeoutWarning);
    idle.setInterrupts(DEFAULT_INTERRUPTSOURCES);
    window.addEventListener('storage', (event: StorageEvent) => {
      if (event.key === 'sloLogout') {
        const nameId = this.sessionStorage.getItemAsString('NameID');
        const userID = this.getUser()?.Code;

        if (nameId && userID) {
          this.revokeEmergencyAccess()
            .pipe(switchMap(() => this.authService.logout()))
            .subscribe(() => {
              this.logoutOktaUser(LogoutReason.SessionExpired); // fires only once
            });
        }
      }
    });

    // User has been idle for [GUI TIMEOUT Site Parameter] seconds - Display warning modal, if applicable
    idle.onIdleStart.subscribe(() => {
      if (this.isAppModeFOCUSRDE() && window.location.href.endsWith('/focus')) {
        this.idleReset();
        return;
      }

      if (window.location.href.endsWith('/login')) {
        this.idle.stop();
        this.timedOut = false;
        return;
      }

      // GUI TIMEOUT CLOSE FORMS Site Parameter check
      //   if Y, show modal
      //   if N and there are no open items, show modal
      //   else reset idle timer
      if (this.idleCloseForms || !this.openItemsService.anyOpenPills()) {
        this.idleModal();
      } else {
        this.idleReset();
      }
    });

    // User activity resumes, reset idle monitor
    idle.onIdleEnd.subscribe(() => {
      this.idleReset();
    });

    // User timed out
    idle.onTimeout.subscribe(() => {
      this.authService.logout();
      if (this.openItemsService.getDirtyItemsCount() > 0 && !this.idleCloseForms) {
        this.toastService.genericToast('Unsaved Changes', 'A page has unsaved changes.', 'warning');
        this.idleReset();
      } else {
        this.authService.logout();
        this.logout(LogoutReason.Timeout);
      }
    });
  }

  /** Resets idle activity timer */
  idleReset(): void {
    this.idle.stop();
    this.keepAlive.stop();
    this.idle.watch();
    //we need to wait before activating keepalive, otherwise it won't be
    setTimeout(() => this.keepAlive.start(), 100);
    this.timedOut = false;
  }

  /** Opens Idle Warning Modal */
  idleModal(): void {
    const message = 'For security purposes you will be signed out in ' + this.idleTimeoutWarning + ' seconds.';
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Session About to End',
        message,
        idle: true,
        timeoutWarning: this.idleTimeoutWarning,
        responseButtons: [
          { text: 'Sign Out', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Stay Signed In', value: 'stay', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );

    modalOptions.ignoreBackdropClick = true;
    modalOptions.keyboard = false;

    this.idleModalRef = this.modalService.show(MessageComponent, modalOptions);

    // Note: By attempting to select either button on modal the idle timer will have been reset (e.g. cursor activity on page)
    //       Timer countdown on message component will close modal and set timedOut parameter if no button is selected
    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      finishedSubscriber.unsubscribe();
      if (this.idleModalRef.content.formsaved) {
        // 'STAY LOGGED IN' Button Clicked
        if (this.idleModalRef.content.value === 'stay') {
          this.idleReset();
        }
        if (this.idleModalRef.content.value === 'Cancel') {
          if (this.openItemsService.getDirtyItemsCount() > 0) {
            this.toastService.genericToast('Unsaved Changes', 'A page has unsaved changes.', 'warning');
            this.idleReset();
          } else {
            this.logoutCheck();
          }
        }
      } else if (this.idleModalRef.content.timedOut) {
        // Modal Closed by Modal Timeout
        //  If Idle Timeout was reset due to user activity that does NOT result in clicking either button, logout
        //  Otherwise, idle.onTimeout method will handle logout
        if (!this.timedOut) {
          if (this.idleCloseForms) {
            this.closeAllModals();
            this.logout(LogoutReason.Timeout);
            return;
          } else {
            this.logoutCheck();
          }
        }
      } else {
        // 'LOG OUT' Button Clicked
        this.logoutCheck();
      }
    });
  }

  /** getPasswordInfo retrieves information about the user password such as how many characters are required
   * for the user's password.
   * @return JSON data from the /password method (SEE SWAGGER DOCUMENTATION)
   */
  public getPasswordInfo(): Observable<SecurityDefn> {
    return this.authService.getPasswordInfo();
  }

  public loginAsSSOUser(stateUrl) {
    let isLoggedIn = localStorage.getItem('isLoggedInTab');
    let isRDELogin = localStorage.getItem('isRDELogin');
    let isCMLogin = localStorage.getItem('isCMLogin');
    this.authService.getAuthType().subscribe((authType: string) => {
      if (authType === 'SSO' && isLoggedIn === 'y' && isRDELogin !== 'y' && isCMLogin === 'y') {
        this.authService.validateSSOUserSession(stateUrl).subscribe((response) => {
          window.location.href = response?.url;
        });
      } else {
        this.router.navigate(['/login'], { queryParams: { returnUrl: stateUrl } });
      }
    });
  }

  /** getHyperLinkFromGUID retrieves routing information from the database for the GUID being sent.
   * @param EmailToken - string - Hexadecimal GUID value to check database for.
   * @returns Observable to EmailHyperlinkNavigation Object
   */
  public getHyperLinkFromEmailAccessToken(EmailToken: string): Observable<EmailHyperlinkNavigation> {
    return this.authService.getHyperLinkFromEmailAccessToken(EmailToken);
  }

  /** Get SideBar visible state
   * @returns boolean Sidebar state
   */
  getSideBarState(): boolean {
    if (this.sideBarState === null) {
      this.sideBarState = this.localStorage.getItemAsValue<boolean>('sideBarState', true);
    }
    return this.sideBarState;
  }

  /** Set SideBar visible state
   * @param state boolean of visible state
   */
  //todo it should not be here. Side bar is UI and does not belong to service
  public setSideBarState(state: boolean, save: boolean): void {
    this.sideBarState = state;
    if (save) {
      this.localStorage.setItem('sideBarState', state);
    }
    this.updateSideBarState();
  }

  public updateSideBarState(): void {
    if (this.getSideBarState() && this.isAuthenticated()) {
      document.body.classList.remove('sidebar-is-closed');
      document.body.classList.add('sidebar-is-open');
    } else {
      document.body.classList.remove('sidebar-is-open');
      document.body.classList.add('sidebar-is-closed');
    }
    this.sideBarVisibilityChanged.emit(this.sideBarState);
  }

  /** accessor method for the private variable midasUser
   * @return Midas User as MidasUser type object
   */
  public getUser(): MidasUser {
    if (!this.midasUser) {
      this.midasUser = this.commonProperties.getMidasUser();
      // AB#1780622: a page refresh wipes this service's in-memory siteAuthType (populated only by
      // setUserToken, which runs on a fresh login, never on a refresh) while the user's own session
      // survives via commonProperties' storage-backed restore right above — without this, isSiteSSO()
      // stays permanently false for the rest of that restored session, silently un-hiding Security
      // Definition and its Favorite the moment the page reloads. Guarded on siteAuthType still being
      // unresolved so a session that already cached it (the fresh-login path) never re-fires here.
      if (this.midasUser && this.siteAuthType === null) {
        this.cacheSiteAuthType();
      }
    }
    return this.midasUser;
  }

  /** accessor method for the private variable sessionID
   * @return Session ID as number
   */
  public getSessionId(): number {
    if (!this.midasUser) {
      return null;
    }
    return this.midasUser.SessionID;
  }

  /** accessor method which sets the current user information
   * @param user as a MidasUser object
   */
  public setUser(user: MidasUser): void {
    user.AuthFunctionsObj = {};

    if (user.AuthFunctions) {
      for (const userFunction of user.AuthFunctions) {
        user.AuthFunctionsObj[userFunction.FuncCode] = userFunction.SecurityLevel;
      }
    }

    user.WorklistFunctionsObj = {};

    if (user.WorklistFunctions) {
      for (const listFunction of user.WorklistFunctions) {
        user.WorklistFunctionsObj[listFunction.FuncCode] = listFunction.SecurityLevel;
      }
    }

    // Add Angular Focus Study Auth Function ('ANGFE' and/or 'ANGFI'), if applicable
    // this is a special grouped function for use in Entry / Lookup menu
    this.groupAuthFunctions(user, ['FPE', 'FEE', 'FPRE'], 'ANGFE');
    this.groupAuthFunctions(user, ['FCI', 'FPRI'], 'ANGFI');

    // Merge Encounter routing discriminator: MGENC is used as the URL segment
    // (/patient-data-management/MGENC) to distinguish the Merge Encounter tab from the Merge Patient
    // tab (/patient-data-management/MG). Both are secured by MG at the API level — no separate IRIS
    // FunctionList entry is needed. This derivation ensures the MGENC tab renders for any user who
    // can access MG. Keep until the routing is consolidated or a dedicated IRIS code is added.
    this.groupAuthFunctions(user, ['MG'], 'MGENC');

    // Add Angular RDE Definition Auth Function ('RDED'), if applicable
    // this is a special grouped function for the combined Remote Data Entry Definition listing
    this.groupAuthFunctions(user, [MidasFunctions.RDEDR, MidasFunctions.RDEDP, MidasFunctions.RDEEHE], MidasFunctions.RDED);

    this.midasUser = user;
    this.commonProperties.setMidasUser(this.midasUser);

    this.clearAppMode();
  }

  /** accessor method for the private variable loggedIn
   * @return loggedIn status as a boolean
   */
  public isUserLoggedIn(): boolean {
    return this.isAuthenticated();
  }

  /** configureKeepAlive is used to initialize the Keep Alive service with standard settings
   * If the keepalive fails, the system will log the current user out of the application.
   */
  public configureKeepAlive(): void {
    // sets the ping interval to 120 seconds
    this.keepAlive.interval(120);
    const keepAliveURL = this.Config.ApiUrl + '/api/home/keepsessionalive/';
    const options = {
      headers: new HttpHeaders({ 'Content-Type': 'application/json' }),
    };
    this.keepAlive.request(new HttpRequest('POST', keepAliveURL, null, options));
    console.log('Starting KeepAlive');
    this.keepAlive.start();
    this.keepAlive.onPingResponse.subscribe(
      (response) => {
        // `SessionMessage.Message` carries an administrator message sent from System Management ->
        // Display Jobs (Message user / Message All Users). Show it before acting on Terminate, so a
        // "the system is going down" message still reaches a session that is also being terminated —
        // this mirrors MainMDIForm.vb:3947-3958, which shows the message first and shuts down second.
        // Without this branch the message was written to the globref and silently discarded for every
        // web user, while the sender's UI reported "Message sent."
        this.showSessionMessage(response?.body?.Message);

        if (response?.body?.Terminate) {
          console.log('Session Terminated from Server');
          this.logout(LogoutReason.SessionExpired);
        }
      },
      (err) => {
        console.error('KeepAlive Error: ' + err);
        this.logout(LogoutReason.Timeout);
      }
    );
    this.keepAlive.ping();
  }

  /**
   * Shows an administrator message delivered on the keep-alive response (System Management -> Display
   * Jobs -> Message user / Message All Users, or the same action from the legacy WinForms client).
   *
   * A modal rather than a toast, deliberately: legacy uses a blocking `MidasMessageBox`
   * (`MainMDIForm.vb:3950-3952`), because these messages are things like "the system is going down in ten
   * minutes" and a toast that auto-dismisses while the user is away defeats the point. One button, no
   * choice — there is nothing to decide, only to acknowledge.
   *
   * Guarded against re-entry: the keep-alive polls on an interval and the server may still be returning
   * the same message on the next poll, so a second modal must not stack on the first.
   * @param message the message text from `SessionMessage.Message`; ignored when empty
   */
  private showSessionMessage(message: string): void {
    if (!message || message.trim() === '' || this.sessionMessageModalRef) {
      return;
    }

    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Message',
        message,
        responseButtons: [
          { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close },
        ],
      },
      'message-dialog'
    );

    this.sessionMessageModalRef = this.modalService.show(MessageComponent, modalOptions);

    const hiddenSubscriber = this.sessionMessageModalRef.onHidden.subscribe(() => {
      hiddenSubscriber.unsubscribe();
      this.sessionMessageModalRef = null;
    });
  }

  /** getting parametrs related to idling and starts a idle timer */
  public setIdleParameters(): void {
    // Get GUI TIMEOUT Site Parameters and configure/start idle service (if value exists)
    this.coreService.getSiteParameter('GUI TIMEOUT SCREEN').subscribe((parameter) => {
      if (parameter) {
        this.idle.setIdle(Number(parameter));
        this.idle.watch();
      }
    });
    this.coreService.getSiteParameter('GUI TIMEOUT CLOSE FORMS').subscribe((parameter) => {
      this.idleCloseForms = parameter === 'Y' ? true : false;
    });

    this.coreService.getSiteParameter('FOCUS STUDY WEB PATH').toPromise();
    this.loadSiteParameterRDE();
  }
  private async loadSiteParameterRDE() {
    const siteURL$ = this.coreService.getSiteParameter('RDE WEB PATH');
    return (this.urlData = await lastValueFrom(siteURL$));
  }
  /** Login manages the loggedIn state for a user. */
  public login(): void {
    this.loggedIn = true;
    this.timedOut = false;
    this.unauthorizedCall = false;
    this.sessionExpired = false;
    this.openItemsService.midasUserCode = this.getUser().Code;
    this.openItemsService.initializeItemList();
    this.configureKeepAlive();
    this.setIdleParameters();
  }

  /** Getter for UserAuthApi as defined in the coreService */
  public get Config(): UIUXEnvironmentConfigurationExtended {
    return this.environmentService.Config;
  }

  /** Login User
   * @param userName - string
   * @param password - string
   * @param appMode - MidasAppMode (What kind of login is this)
   * @returns Promise to an AuthResult
   */
  public async userLogin(
    userName: string,
    password: string,
    appMode: MidasAppMode,
    loginUI: boolean = true
  ): Promise<AuthResult> {
    // Explicitly set to timedOut in the event a user attempts to log back in.
    this.timedOut = false;
    this.unauthorizedCall = false;
    this.sessionExpired = false;

    const result = await this.authService.login(userName, password, MidasPlusProduct.CareMgmt, appMode).toPromise();

    if (result.Token) {
      this.setUserToken(result, loginUI);
    }

    return result;
  }

  // reinitIdle defaults to loginUI so existing callers (fresh login: true; guest/RDE login: false)
  // keep their current behavior unchanged; EA re-apply is the only caller that needs to diverge
  // (stay logged in, but skip the idle/keepalive restart).
  public setUserToken(authResult: AuthResult, loginUI = true, reinitIdle: boolean = loginUI): void {
    this.loggedIn = loginUI;
    this.environmentService.ApiToken = authResult.Token;
    this.openItemsService.midasUserCode = authResult.User.Code;
    this.openItemsService.initializeItemList();

    // Task G (AB#1778217): authResult.User already has ActiveRoles/ActivePrivacyProfile from IRIS
    // (they're in the User model at lines 50-51), just store it directly
    this.setUser(authResult.User as MidasUser);
    this.midasUser = authResult.User as MidasUser;

    this.configureKeepAlive();
    this.cacheSiteAuthType();

    if (reinitIdle) {
      this.setIdleParameters();
    }
  }

  public validateToken(integration_key: string, userID: string, route: ActivatedRoute, router: Router): void {
    this.authService.validateIntegrationToken(integration_key, userID).subscribe(
      (resp) => {
        if (resp?.LoginStatus === UserLoginStatus.OK && resp?.Token) {
          this.setUserToken(resp);
          this.setUser(resp.User as MidasUser);

          let primaryRoute: string = '/home';
          let returnURL: string;

          route.queryParams.subscribe((params) => {
            if (resp.User.Preferences?.WorklistStartup) {
              primaryRoute = '/worklist';
            }

            returnURL = params.returnUrl ? params.returnUrl : primaryRoute;
          });

          router.navigate([returnURL]);
        } else {
          this.integrationStatus.next(`Invalid token for ${userID}`);
        }
      },
      () => {
        this.integrationStatus.next(`Failed to validate ${userID}`);
      }
    );
  }

  /** sendForgetPasswordMail
   * @param userName is the user name for the user's account that is having its password changed
   * @param AppCode is the app code for angular/legacy
   * @returns Observable
   */
  public sendForgetPasswordMail(userName: string, AppCode: number = 1): Observable<number> {
    return this.authService?.sendForgetPasswordMail(userName, AppCode);
  }

  /** Load User
   * @returns Observable to User Object
   */
  public loadUser(): Observable<User> {
    return this.authService.loadUser(MidasPlusProduct.CareMgmt);
  }

  /** saveChangedPassword will save an updated password
   * @param UserOID is the user OID for the user's account that is having its password changed
   * @param OldPass is the old password (encrypted already)
   * @param NewPass is the new password (encrypted already)
   * @return Observable to PasswordChangeResult
   */
  public saveChangedPassword(oldPass: string, newPass: string): Observable<PasswordChangeResult> {
    return this.authService.changePassword(oldPass, newPass);
  }

  /** Activate Emergency Access for the current user — legacy's Tools > "Activate Emergency Access" (AB#1778217).
   * Legacy's own trace re-logs the user in afterward (`UserLogin` with `EmerAccessActivate=true`), which mints
   * a new session; the WebAPI mirrors that and returns the full re-login `AuthResult` — apply it with
   * {@link applyEmergencyAccessResult}.
   * @returns Observable to the re-login AuthResult (new token/session)
   */
  public activateEmergencyAccess(reason: string): Observable<AuthResult> {
    // Format timestamp in user's local timezone (matches legacy's Date.Now which ran on the user's machine).
    // This ensures the email notification reflects the user's actual local time (e.g., IST), not the server's
    // timezone (e.g., CST when server is in US). Format matches legacy: "MM/dd/yyyy h:mm tt".
    const now = new Date();
    const activatedOn = now.toLocaleString('en-US', {
      month: '2-digit',
      day: '2-digit',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
    return this.authService.activateEmergencyAccess({ Reason: reason, ActivatedOn: activatedOn });
  }

  /** End Emergency Access for the current user — legacy's Tools > "End Emergency Access" (AB#1778217). Same
   * re-login/new-session shape as {@link activateEmergencyAccess}.
   * @returns Observable to the re-login AuthResult (new token/session)
   */
  public endEmergencyAccess(): Observable<AuthResult> {
    return this.authService.endEmergencyAccess();
  }

  /** Applies the re-login result from {@link activateEmergencyAccess}/{@link endEmergencyAccess}: swaps in the
   * new token/session (legacy's "SessionID is updated to a new one" after activate/end) and records the
   * client-side activation flag read by {@link isEmergencyAccessActive}.
   * @param authResult the AuthResult returned by activateEmergencyAccess/endEmergencyAccess
   * @param isActive whether this call was an activation (true) or an end (false)
   */
  public applyEmergencyAccessResult(authResult: AuthResult, isActive: boolean): void {
    // Task G (AB#1778217): Use setUserToken to properly store the user with ActiveRoles/ActivePrivacyProfile
    // setUserToken() is what actually assigns to this.midasUser; setUser() only mutates in place.
    // true = stay logged in (the EA re-login never logged the user out); false = don't reinit idle/keepalive.
    this.setUserToken(authResult, true, false);

    this.sessionStorage.setItem<boolean>(this.emergencyAccessStorageKey, isActive);
    // Task G (AB#1778217): Emit state change so User Definition can reload and show session-merged roles
    this.emergencyAccessState.next(isActive);
  }

  /** Whether Emergency Access is currently active for this session (AB#1778217).
   * @returns boolean
   */
  public isEmergencyAccessActive(): boolean {
    return this.sessionStorage.getItemAsValue<boolean>(this.emergencyAccessStorageKey, false);
  }

  /** Ends an active Emergency Access without re-login, ahead of the server logout. Never errors, so logout
   * always proceeds.
   * @returns Observable that emits once the end call settles (immediately when EA is not active)
   */
  private revokeEmergencyAccess(): Observable<unknown> {
    if (!this.isEmergencyAccessActive()) {
      return of(null);
    }
    // Clear first so a repeated logout or the CMCleanup fallback does not send a second end.
    this.sessionStorage.setItem<boolean>(this.emergencyAccessStorageKey, false);
    return this.authService.endEmergencyAccess().pipe(
      timeout(this.emergencyAccessRevokeTimeoutMs),
      catchError(() => of(null))
    );
  }

  /** saveChangedPassword will save an updated password
   * @param UserOID is the user OID for the user's account that is having its password changed
   * @param OldPass is the old password (encrypted already)
   * @param NewPass is the new password (encrypted already)
   * @return Observable to PasswordChangeResult
   */
  public saveChangedExpiredPassword(
    userName: string,
    oldPass: string,
    newPass: string
  ): Observable<PasswordChangeResult> {
    return this.authService.changeExpiredPassword(userName, oldPass, newPass);
  }

  /** logs out the user which ends the keepalive, removes the logged in flag
   *  and removes data from session storage and then routes to the login page.
   */
  public logout(logoutReason: LogoutReason = LogoutReason.CodeFlow): void {
    if (this.emergencyAccessRevokePending) {
      return;
    }
    // EA must end before the server logout drops the session it needs.
    if (this.isEmergencyAccessActive()) {
      this.emergencyAccessRevokePending = true;
      this.revokeEmergencyAccess().subscribe(() => {
        this.emergencyAccessRevokePending = false;
        this.logout(logoutReason);
      });
      return;
    }
    // AB#1778958: close the access-log rows of every open page while the session is still valid (a user logout).
    // After a timeout / expiry / 401 the session is already gone, so the rows are dropped without posting.
    if ((logoutReason === LogoutReason.CodeFlow || logoutReason === LogoutReason.Manual) && this.midasUser) {
      // The exits must reach the server BEFORE the session is ended: authService.logout() (or the SSO redirect that
      // follows it) would otherwise race them, and an exit that arrives after the session is gone fails with a 401
      // or is cancelled by the page navigation - leaving the row with a blank Date/Time Out. Wait for the exits,
      // but never longer than ACCESS_LOG_CLOSE_WAIT_MS: a slow or failing server must not keep the user signed in.
      // With no open rows this completes synchronously, so logout is unchanged for a user with nothing open.
      this.accessLogRows
        .closeAllScopes()
        .pipe(
          timeout(ACCESS_LOG_CLOSE_WAIT_MS),
          catchError(() => of(undefined)),
          take(1)
        )
        .subscribe(() => this.performLogout(logoutReason));
      return;
    }
    this.accessLogRows.discardAllScopes();
    this.performLogout(logoutReason);
  }

  /** The logout itself - clears the session and routes to the login page. `logout` runs it once the open pages'
   * access-log rows have been closed (or dropped). */
  private performLogout(logoutReason: LogoutReason): void {
    if (this.getSessionId()) {
      localStorage.setItem('LOGOUT_SESSION', this.getSessionId().toString());
      localStorage.setItem('doc-viewer-session', Date.now().toString()); // using timestamp as value
    }
    this.clearAppMode();
    // Only close a modal that is actually open right now. BsModalService.hide() with no id doesn't hide
    // synchronously - it defers to a setTimeout(TRANSITION_DURATIONS.BACKDROP) that then hides whatever is
    // in its internal `loaders` array at the time the timeout FIRES, not at call time. Calling this
    // unconditionally schedules that deferred hide-all even when nothing is open, so if the post-logout
    // navigation to /login shows a new modal (e.g. showSystemUnavailableMessage()) within that ~150ms
    // window, the stale timeout wipes it out and fires its onDismiss (e.g. redirect to about:blank).
    if (this.modalService.getModalsCount() > 0) {
      this.modalService.hide();
    }
    this.logoutReason = logoutReason;

    switch (logoutReason) {
      case LogoutReason.Timeout:
        this.timedOut = true;
        break;
      case LogoutReason.SessionExpired:
        this.sessionExpired = true;
        break;
      case LogoutReason.Unauthorized:
        this.unauthorizedCall = true;
        break;
    }

    this.appMode = null;

    // EUM users have no SAML NameID, so they sign out through the EUM Logout URL instead.
    if (this.midasUser && this.sessionStorage.getItemAsString('ssoProvider') === 'eum') {
      this.logoutEum();
      return;
    }

    // Logout the user
    this.nameId = this.sessionStorage.getItemAsString('NameID');
    this.sessionIndex = this.sessionStorage.getItemAsString('SessionIndex');
    const SLO = this.sessionStorage.getItemAsString('SLO');
    if (!this.nameId || SLO === '0' || !SLO) {
      if (this.midasUser) {
        this.authService.logout().subscribe(
          () => {},
          () => {} //we do not care if it fails or not. If user already logged out or session is invalid
        );
        // Stop idle
        this.logoutEvent.emit();

        // Log user out of web interface regardless of successful API Call, requiring new session to be established.
        this.loggedIn = false;

        // Remove user from memory
        this.midasUser = null;

        this.environmentService.ApiToken = null;

        // Perform Care Management Cleanup
        this.CMCleanup(true);

        this.loggingOut = false;

        // Redirect to appropriate login
        const redirect = this.isAppModeRDE()
          ? '/rde/login'
          : this.isAppModeFOCUSRDE() &&
            !this.isPrevieMode() &&
            !this.unauthorizedCall &&
            !this.timedOut &&
            !this.sessionExpired
          ? '/focus'
          : '/login';

        if (!this.showSwitchSitesMenu) {
          this.router.navigate([redirect], { queryParams: { menu: 0 }, state: { reason: logoutReason } });
        } else {
          this.router.navigate([redirect], { state: { reason: logoutReason } });
        }
      }
    } else {
      const userID = this.getUser().Code;

      this.authService.logout().subscribe(() => {
        this.authService.getIsLoggedInFlag(userID).subscribe((data) => {
          if (data) {
            this.LogoutSSO();
          } else {
            const signonurl = this.sessionStorage.getItemAsString('signonurl');
            window.location.href = signonurl;
          }
        });
      });
    }
  }
  /**
   * Signs an EUM user out with a single EumSignOut call (EUM session, CM session and session cookie)
   * and then opens the application's login page.
   */
  private logoutEum(): void {
    const [base, hash] = window.location.href.split('#/');
    const firstSegment = hash?.split('/')[0];
    const baseUrl = firstSegment === 'rde' ? `${base}#/rde` : `${base}#/login`;

    // One call ends the EUM session, ends the CM session, removes the session cookie and returns the login page.
    // If it fails (for example the CM token already expired) there is nothing left to end, so just show the login page.
    this.eumService.eumSignOut(baseUrl).subscribe(
      (response) => this.completeEumLogout(response?.url),
      () => {
        // Best-effort: EumSignOut failed, so end the CM session ourselves. This must be issued before
        // completeEumLogout clears ApiToken, otherwise the request goes out unauthenticated.
        this.authService.logout().subscribe(
          () => {},
          () => {} // we do not care if it fails (session may already be invalid)
        );
        this.completeEumLogout(null);
      }
    );
  }

  /** Cleans up local state and opens the login page returned by EumSignOut (or routes to it when the call failed). */
  private completeEumLogout(loginUrl: string): void {
    this.logoutEvent.emit();
    this.loggedIn = false;
    this.midasUser = null;
    this.environmentService.ApiToken = null;
    this.CMCleanup(true);
    this.loggingOut = false;
    // Lets other tabs know the user signed out
    localStorage.setItem('logout-event', Date.now().toString());

    if (loginUrl) {
      window.location.href = loginUrl;
    } else {
      this.router.navigate(['/login'], { state: { reason: this.logoutReason } });
    }
  }

  LogoutSSO() {
    this.nameId = this.sessionStorage.getItemAsString('NameID');
    this.sessionIndex = this.sessionStorage.getItemAsString('SessionIndex');
    const [base, hash] = window.location.href.split('#/');
    const firstSegment = hash?.split('/')[0];
    const baseUrl = firstSegment === 'rde' ? `${base}#/rde` : `${base}#/login`;

    const payload = {
      NameID: this.nameId,
      SessionIndex: this.sessionIndex,
      baseUrl,
    };
    this.authService.LogoutSSO(payload).subscribe((response) => {
      this.CMCleanup(true);
      this.sessionStorage.clear();
      const form = document.createElement('form');
      form.method = 'POST';
      localStorage.setItem('sloLogout', Date.now().toString()); // using timestamp as value
      form.action = response.url;
      const samlInput = document.createElement('input');
      samlInput.type = 'hidden';
      samlInput.name = 'SAMLRequest';
      samlInput.value = response.saml;
      form.appendChild(samlInput);
      document.body.appendChild(form);
      localStorage.setItem('logout-event', Date.now().toString());
      form.submit();
    });
  }

  logoutOktaUser(logoutReason) {
    this.clearAppMode();

    this.logoutReason = logoutReason;

    switch (logoutReason) {
      case LogoutReason.Timeout:
        this.timedOut = true;
        break;
      case LogoutReason.SessionExpired:
        this.sessionExpired = true;
        break;
      case LogoutReason.Unauthorized:
        this.unauthorizedCall = true;
        break;
    }

    this.appMode = null;
    this.logoutEvent.emit();

    // Log user out of web interface regardless of successful API Call, requiring new session to be established.
    this.loggedIn = false;

    // Remove user from memory
    this.midasUser = null;

    this.environmentService.ApiToken = null;

    // Perform Care Management Cleanup
    this.CMCleanup(true);

    this.loggingOut = false;

    // Redirect to appropriate login
    const redirect = this.isAppModeRDE()
      ? '/rde/login'
      : this.isAppModeFOCUSRDE() &&
        !this.isPrevieMode() &&
        !this.unauthorizedCall &&
        !this.timedOut &&
        !this.sessionExpired
      ? '/focus'
      : '/login';

    this.router.navigate([redirect], { state: { reason: logoutReason } });
  }
  /** CMCleanup cleans up any items that need to be cleaned up on logout.
   * @param logout - Boolean set only true if actually logging out
   */
  CMCleanup(logout: boolean = false): void {
    // Remove data from session storage
    //  If user is launching RDE do not log out user but retain relevant session items
    this.openItemsService.clearItemList();
    const midasUser = this.commonProperties.getMidasUser();
    // Fallback for any logout path that did not end Emergency Access first; must run before the clear.
    if (logout && this.isEmergencyAccessActive()) {
      this.revokeEmergencyAccess().subscribe();
    }
    this.sessionStorage.clear();
    this.localStorage.removeItem('isLoggedInTab');
    this.localStorage.removeItem('isRDELogin');
    this.localStorage.removeItem('isCMLogin');
    this.indexDBService.deleteAllDataBase();
    if (!logout && midasUser) {
      this.commonProperties.setMidasUser(midasUser);
    }

    // End KeepAlive
    if (logout) {
      this.keepAlive.stop();
    }
  }

  /**
   * Check if user is authenticated.
   * @returns boolean for logged in state
   */
  public isAuthenticated(): boolean {
    return this.loggedIn;
  }

  public authenticateWithCurrentUser(): string {
    if (this.midasUser) {
      this.login();
    } else {
      this.midasUser = this.commonProperties.getMidasUser();
      if (this.midasUser) {
        this.login();
      }
    }

    let route: string = null;
    if (this.midasUser) {
      // Browser was refreshed
      if (this.openItemsService.rebuildFromStorage(this.midasUser.Code)) {
        route = '/home';
      }
    }

    return route;
  }

  /** Groups multiple Auth Functions into new, single, function code
   * @param result MidasUser
   * @param group array[a, b, c] of Auth Functions
   * @param newFC new Function Code
   * @return result JSON Object
   */
  private groupAuthFunctions(result: MidasUser, group: Array<MidasFunctions>, newFC: MidasFunctions): void {
    if (result.AuthFunctionsObj && !(result.AuthFunctionsObj[newFC] >= 0)) {
      for (const functionCode of group) {
        if (result.AuthFunctionsObj[functionCode] >= 0) {
          result.AuthFunctionsObj[newFC] = 0;
        }
      }
    }
    if (result.WorklistFunctionsObj && !(result.WorklistFunctionsObj[newFC] >= 0)) {
      for (const functionCode of group) {
        if (result.WorklistFunctionsObj[functionCode] >= 0) {
          result.WorklistFunctionsObj[newFC] = 0;
        }
      }
    }
  }

  /** EncryptString is used to encrypt text using CryptoJS tripleDES encryption.
   * This is done for password encryption primarily.
   * @param text is the text to be encrypted
   * @return Observable to string (text as an encrypted string)
   */
  public encryptString(text: string): Observable<string> {
    return this.authService.encryptString(text);
  }

  /** EncryptCOWString is used to encrypt COW Password using AES encryption.
   * This is done for COW password encryption primarily.
   * @param text is the text to be encrypted
   * @return Observable to string (text as an encrypted string)
   */
  public encryptCOWString(text: string): Observable<string> {
    return this.authService?.encryptCOWString(text);
  }

  /** getSubLevelSecurityLevelForFunction gets the sub level security level of the given function for the user
   * @param functionCode - string - The function Code to check
   * @return number - Indicating level of security.
   *                  0 is full access,
   *                  1 is episode display, no data access
   *                  2 is episode display blocked, no data access
   */
  public getSubLevelSecurityLevelForFunction(functionCode: MidasFunctions): number {
    return this.midasUser?.AuthFunctionsObj[functionCode] as number;
  }

  /** hasFunctionOrWorklistFunctionSecurity checks for the existence of the function code in the list of AuthFunctions and WorklistFunctions
   * @param functionCode - string - The function Code to check
   * @param checkAuth - boolean - defaults to true. If true, method checks the standard authorization functions
   * @param checkWorklist - boolean - defaults to true. If true, method checks the worklist authorization functions
   * @param checkEditFromView - boolean - defaults to true. If true, method will check edit function as well
   * @param moduleFunction - boolean - defaults to true. If true, method will check if function is supported as well
   * @return boolean - Indicating whether or not the user has the desired permissions
   */
  public hasFunctionOrWorklistFunctionSecurity(
    functionCode: MidasFunctions,
    checkAuth = true,
    checkWorklist = true,
    checkEditFromView = true,
    moduleFunction = true
  ): boolean {
    let hasAccess = false;
    const accessCode =
      checkEditFromView && this.cmFunctions.getEditFromView(functionCode) !== ''
        ? functionCode.concat(',', this.cmFunctions.getEditFromView(functionCode))
        : functionCode;
    // If functionCode is already edit, editCode will be ''.
    // If user has edit, they should be able to see something in read only mode if forced to look at it that way.
    if (this.midasUser) {
      if (checkAuth && this.midasUser.AuthFunctionsObj) {
        accessCode?.split(',').forEach((fc) => {
          // This If condition is for indicator graphs alone In angular Indicators Graphs , Profile, Manual Entry are tabs not a sub menu.
          // if (fc === 'GIND' && ['GIND', 'RIND', 'MIND', 'STP', 'QIND'].
          if (
            fc === 'GIND' &&
            ['GIND', 'RIND', 'MIND'].some(
              (indicatorsSubMenu) => this.midasUser.AuthFunctionsObj[indicatorsSubMenu] >= 0
            )
          ) {
            hasAccess = true;
          }
          // Same shape as the GIND check above: System Security (SD) consolidates Security Definition,
          // Secure Comment Maintenance (SCM) and Confidentiality Statement Definition (CS) into one
          // screen/tab set, so the primary code SD must be treated as accessible whenever the user has
          // any one of the three — not just SD itself.
          if (
            fc === 'SD' &&
            ['SD', 'SCM', 'CS'].some(
              (systemSecuritySubMenu) => this.midasUser.AuthFunctionsObj[systemSecuritySubMenu] >= 0
            )
          ) {
            hasAccess = true;
          }
          if (this.midasUser.AuthFunctionsObj[fc] >= 0) {
            hasAccess = true;
          }
        });
      }
      if (checkWorklist && this.midasUser.WorklistFunctionsObj) {
        accessCode?.split(',').forEach((fc) => {
          if (this.midasUser.WorklistFunctionsObj[fc] >= 0) {
            hasAccess = true;
          }
        });
      }
    }
    // If this is a module-level function, check if function is supported
    return moduleFunction ? hasAccess && this.isFunctionSupported(functionCode) : hasAccess;
  }

  /** Returns true if Function Code access is supported
   * @returns boolean
   */
  public isFunctionSupported(functionCode: string): boolean {
    let hasAccess = false;
    // Check if function code is in list of available functions
    if (this.cmFunctions.isInList(functionCode)) {
      hasAccess = true;
      // ... but revoke access if the function level is greater than the environment level [where Production < QA < Development]
      const environmentLevel = this.getEnvironmentLevel();
      const functionLevel = this.getFunctionLevel(functionCode);
      if (functionLevel > environmentLevel) {
        hasAccess = false;
      }
    }
    return hasAccess;
  }

  /** Returns Environment Level - for use in Feature Flagging
   * @returns number - where 'Production' = 2 | 'QA' = 1 | 'Development' = 0
   */
  public getEnvironmentLevel(): number {
    return this.getEnvironmentType() === EnvironmentType.Development
      ? 2
      : this.getEnvironmentType() === EnvironmentType.QA
      ? 1
      : 0;
  }

  /** Returns Function Level of given Function Code - for use in Feature Flagging
   * @param functionCode is the function code
   * @returns number - where 'Production' = 2 | 'QA' = 1 | 'Development' = 0
   */
  public getFunctionLevel(functionCode): number {
    return this.cmFunctions.getFunctionDevelopmentStatus(functionCode) === EnvironmentType.Development
      ? 2
      : this.cmFunctions.getFunctionDevelopmentStatus(functionCode) === EnvironmentType.QA
      ? 1
      : 0;
  }

  /** Returns Environment Type Enum Value from Configuration Settings.
   * @returns Environment Type ('Production' | 'QA' | 'Development')
   */
  public getEnvironmentType(): string {
    let type = 'Production';
    type = !this.Config?.EnvironmentType ? EnvironmentType.Production : this.Config?.EnvironmentType;
    return type;
  }

  /** allowLookupForSecuredEntry determines if user should have ability to launch lookup if episode is secured by sub-level securities
   * @param functionCode for entry module
   * @return boolean - indicating whether or not lookup redirection is granted
   */
  public allowLookupForSecuredEntry(functionCode: MidasFunctions): boolean {
    // Always return false for Focus Process Entry or if security level is "Episode Display Blocked, No Data Access"
    if (
      functionCode === CMFunctionsTree.FocusStudyProcess.IDEdit ||
      this.getSubLevelSecurityLevelForFunction(functionCode) === 2
    ) {
      return false;
    }
    // Get Lookup functionCode from Entry functionCode
    const lookupFunctionCode = this.cmFunctions.getViewFromEdit(functionCode);
    // Determine if user should have ability to launch lookup if episode is secured by sub-level securities
    // TO DO - NEED TO CHECK WITH PRODUCT ON HOW TO HANDLE WORKLIST FUNCTION SECURITY
    //         This may require passing a traverse variable from worklist to identify navigation from worklist
    return this.hasFunctionOrWorklistFunctionSecurity(lookupFunctionCode, true, false, false, true);
  }

  private appMode: MidasAppMode = null;

  /**
   * Clears cached app mode. We need to call it when user switches between apps and navigates to entry pages but not immedeately, as start routing url is always /
   * The app mode code we have is using router.url and it's very slow to call
   * We may want to see if we can explicitly set modes from different components and not determine it by URL
   */
  public clearAppMode(): void {
    this.appMode = null;
  }

  /** Returns application mode based on current url
   * @returns string of application mode
   */
  private getAppMode(): MidasAppMode {
    if (!this.appMode) {
      let url = this.router.url;
      this.appMode = url.startsWith('/rde')
        ? MidasAppMode.RDE
        : url.startsWith('/focus') && !url.startsWith('/focusstudy')
        ? MidasAppMode.FOCUSRDE
        : url.startsWith('/preview')
        ? MidasAppMode.FOCUSRDE
        : MidasAppMode.CM;

      const tabTitle = this.isAppModeRDE()
        ? 'Remote Data Entry'
        : this.isAppModeFOCUSRDE() && !url.startsWith('/preview')
        ? 'Focus Study Web'
        : this.isAppModeFOCUSRDE() && url.startsWith('/preview')
        ? 'Form Preview'
        : 'Care Management';

      this.titleService.setTitle(tabTitle);
    }
    return this.appMode;
  }

  /** Returns boolean value if appMode is Care Management */
  public isAppModeCM(): boolean {
    return this.getAppMode() === MidasAppMode.CM;
  }

  /** Returns boolean value if appMode is RDE */
  public isAppModeRDE(): boolean {
    return this.getAppMode() === MidasAppMode.RDE;
  }

  /** Returns boolean value if appMode is Focus (Unauthenticated) */
  public isAppModeFOCUSRDE(): boolean {
    return this.getAppMode() === MidasAppMode.FOCUSRDE;
  }

  /** Returns boolean value if app is in Preview Mode */
  public isPrevieMode(): boolean {
    let url = this.router.url;
    return url.startsWith('/preview') ? true : false;
  }

  /** Returns the authentication type that's configured for the system
   * @returns Observable<MidasAuthType> {Result: string, Status: string}
   */
  public getAuthType(): Observable<MidasAuthType> {
    return this.authService.getAuthType();
  }

  /**
   * AB#1780622. Fires once per {@link setUserToken} (i.e. once per login, any auth mode) to populate
   * {@link siteAuthType} for {@link isSiteSSO}'s synchronous reads. Not routed through any component's
   * `subSink` — this service outlives every component, so there is nothing to unsubscribe it from.
   */
  private cacheSiteAuthType(): void {
    this.getAuthType().subscribe({
      next: (authType) => {
        this.siteAuthType = authType;
        this.siteAuthTypeResolved.emit();
      },
      error: () => {
        this.siteAuthType = null;
        this.siteAuthTypeResolved.emit();
      },
    });
  }

  /**
   * AB#1780622. True once the site's auth mode is known to be SSO — synchronous, for callers (list
   * filters, template bindings) that cannot await an HTTP round trip. `false` (not an error) until
   * {@link cacheSiteAuthType} resolves, which is the deliberate fail-open: nothing hides on a race or
   * a failed check, only once SSO is positively confirmed.
   */
  public isSiteSSO(): boolean {
    return this.siteAuthType === MidasAuthType.SSO || this.siteAuthType === MidasAuthType.EUM;
  }

  /** Verifies the midas user credentials
   * @param UserName string midas account username
   * @param Password string midas account password
   * @returns  Observable<number>  response from the server
   */
  public actDirUsernameVerify(userName: string, password: string): Observable<number> {
    return this.authService.activeDirectoryUserNameVerify(userName, password);
  }

  /** Links an AD account to a Midas account and returns the User obect
   * @param userSID an SID from Active Directory
   * @param uname a Midas account User Code
   * @param domainUserName the Active Directory domain and username
   * @returns Observable<
   * {
   *   "DeletePassword": 0,
   *   "Login": {MidasUser},
   *   "Status": "OK",
   *   "UpdateDomainName": 0,
   *   "UpdateNetwork": 0
   * }>
   * if there's an error
   * {
   *   "DeletePassword": "Not executed",
   *   "Error": "UpdateNetwork",
   *   "Login": "Not executed",
   *   "Status": "OK",
   *   "UpdateDomainName": "Not executed",
   *   "UpdateNetwork": 1
   * }
   */
  public registerADUser(
    adUserName: string,
    adPassword: string,
    userName: string,
    password: string
  ): Observable<AuthResult> {
    return this.authService.registerADUser(adUserName, adPassword, userName, password);
  }

  public registerCWUCUser(userToken: string, userName: string, password: string): Observable<AuthResult> {
    return this.authService.registerCWUCUser(userToken, userName, password);
  }

  /** Generates token method to generate integration token */
  public generateToken(): void {
    this.authService.generateToken().subscribe((resp) => {
      if (resp?.Token && resp.ConnectionProtocol) {
        this.integrationToken.next(`${resp.ConnectionProtocol}token:${resp.Token},usercode:${this.getUser().Code}`);
      }
    });
  }

  /** Clears token */
  public clearToken(): void {
    this.integrationToken.next('');
  }

  /** Clears status */
  public clearStatus(): void {
    this.integrationStatus.next('');
  }

  /** determines if logged in user is guest
   * @return true if guest user
   */
  public isGuestUser(): boolean {
    return (
      this.midasUser?.Code === 'RRDE' ||
      this.midasUser?.Code === 'FOCUSRDE' ||
      this.midasUser?.Code === 'PRDE' ||
      this.midasUser?.Code === 'RDEEHE'
    );
  }

  /** loginCurrentWindowsUser attempts to log the user in using the current windows user credentials */
  public getCurrentWindowsUserToken(): Observable<string> {
    let httpHeaderAccepts: string[] = ['application/json'];

    let requestHeaders = new HttpHeaders();
    requestHeaders = requestHeaders.set('Accept', httpHeaderAccepts);

    return this.http.request<string>('get', `${this.environmentService.Config.UserAuthApi}auth/user`, {
      withCredentials: true,
      headers: requestHeaders,
    });
  }

  public loginWithCurrentWindowsUserToken(userToken: string): Observable<AuthResult> {
    return this.authService.validateWinAuthToken(userToken);
  }

  /**
   * isAFocusRule determines whether a given function code is a focus function code.
   * @param functionCode - string - Function Code
   * @returns string - the correct focus form type based on the function code.
   */
  isAFocusRule(functionCode: MidasFunctions): FocusDefnType {
    switch (functionCode) {
      case 'FPRE':
      case 'FPRI':
        return FocusDefnType.Process;
      case 'FEE':
        return FocusDefnType.Encounter;
      case 'FPE':
      case 'FCI':
        return FocusDefnType.Patient;
      default:
        return null;
    }
  }

  /** logout executed by menu item in header or by idle timeout - checks for unsaved items. */
  logoutCheck(): void {
    const dirtyIndex = this.openItemsService.getIndexOfDirty();
    const thisItem = this.openItemsService.getItem(dirtyIndex);
    // Check for unsaved items.
    const dirtyItemsCount = this.openItemsService.getDirtyItemsCount();
    if (dirtyItemsCount === 1 && thisItem?.name !== 'Worklist') {
      this.toastService.genericToast('Unsaved Changes', 'A page has unsaved changes.', 'warning');
    }
    if (dirtyItemsCount > 0) {
      this.idleReset();
    }
    if (dirtyItemsCount > 1) {
      return;
    } else if (dirtyItemsCount === 1) {
      if (dirtyIndex && dirtyIndex >= 0) {
        if (thisItem?.name === 'Worklist') {
          this.loggingOut = true;
          // Navigate home, which will also save the worklist.
          this.router.navigate(['/home']);
        } else {
          return;
        }
      }
    } else {
      this.closeAllModals();
      this.logout(LogoutReason.Manual);
    }
  }

  /** Close all modals */
  closeAllModals(): void {
    for (let i = 1; i <= this.modalService.getModalsCount(); i++) {
      this.modalService.hide(i);
    }
  }

  /** Login Guest User (RDE and Focus Unauthenticated Only)
   * @param stateUrl is the URL attempting to be accessed
   * @return boolean
   */
  public async loginAsGuest(stateUrl: string): Promise<boolean> {
    const appMode = stateUrl.toLowerCase().startsWith('/rde/home') ? MidasAppMode.RDE : MidasAppMode.FOCUSRDE;
    const loginResult = await this.userLogin('', '', appMode, false);
    if (loginResult?.LoginStatus === 'OK') {
      this.setUser(loginResult.User as MidasUser);
      this.loggedIn = true;
    }
    return this.loggedIn;
  }

  /** Login RRDE, PRDE, or RDEEHE form (RDE Unauthenticated Only)
   * @param formType is the type of the form selected in the RDE home screen
   */
  public loginRDEForm(formType: string): void {
    let appMode: MidasAppMode;
    if (formType === 'pt-relation') {
      appMode = MidasAppMode.PRDE;
    } else if (formType === 'employee-health') {
      appMode = MidasAppMode.RDEEHE;
    } else {
      appMode = MidasAppMode.RRDE;
    }
    this.userLogin('', '', appMode, false).then((loginResult: AuthResult) => {
      if (loginResult?.LoginStatus === 'OK') {
        this.setUser(loginResult.User as MidasUser);
        this.loggedIn = true;
      }
    });
  }

  /** getSecureHeader - Header line for secure comments
   * @param updateOnly boolean - flag for returning update text string vs. original header
   * @return string - the header line for secure comments
   */
  public getSecureCommentsHeader(updateOnly: boolean = false): string {
    let username = 'anonymous';
    if (this.commonProperties.getMidasUser()) {
      const user = this.getUser();
      username = user.Name;
    }
    if (updateOnly) {
      return ' - updated by ' + username + ' ' + this.getTimeStamp();
    } else {
      return '--- ' + this.getTimeStamp() + ' by ' + username + ' ---\n';
    }
  }

  /** getTimeStamp - Timestamp for additions and modifications
   * @return string - The Timestamp as a string
   */
  private getTimeStamp(): string {
    const now = new Date();
    let timestamp = now.getMonth() + 1 + '/' + now.getDate() + '/' + now.getFullYear();
    let hour = now.getHours();
    let ampm = hour > 11 ? 'PM' : 'AM';
    if (hour === 0) {
      hour = 12;
    } else {
      if (hour > 12) {
        hour -= 12;
      }
    }
    const minutes = now.getMinutes();
    let hourString = '' + hour;
    if (hourString.length < 2) {
      hourString = '0' + hourString;
    }
    let minuteString = '' + minutes;
    if (minuteString.length < 2) {
      minuteString = '0' + minuteString;
    }
    timestamp = timestamp + ' ' + hourString + ':' + minuteString + ' ' + ampm;
    return timestamp;
  }
}