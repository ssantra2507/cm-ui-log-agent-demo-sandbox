import { ChangeDetectorRef, Component, OnDestroy, OnInit, ViewEncapsulation, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { from } from 'linq-to-typescript';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import { FunctionLevel, HomePageUpdate, MidasFunctions } from 'projects/cm-midas-api';
import { Navigation } from 'src/cm-core/classes/navigation';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { Utilities } from 'src/cm-core/classes/utilities';
import { BehaviorSubject } from 'rxjs';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { CareManagementFunctions, CMFunctionsTree, FeatureLevel } from 'src/cm-model/classes/care-management-functions';
import { MidasUser, PillEntity } from 'src/cm-model/public-api';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import {
  AuthenticationService,
  CoreService,
  EncounterService,
  HomeService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { formatDate } from '@angular/common';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

/** Hyperlink Object Interface */
interface HyperlinkObject {
  /** Hyperlink Object */
  functionCode: MidasFunctions;
  patientOID: number;
  encounterOID: number;
  episodeOID: number;
  nonpatientName: string;
  focusOID: number;
}

/** component declaration for the home component. */
@Component({
  standalone: false,
  // tslint:disable-next-line: component-selector
  selector: 'cm-app-home',
  encapsulation: ViewEncapsulation.None,
  templateUrl: './home.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./home.component.scss'],
})

/** Properties for the Home Page */
export class HomeComponent extends OpenComponent<PillEntity> implements OnInit, OnDestroy {
  /** User preferences object */
  midasUser: MidasUser;
  /** object containing modal panel */
  private bsModalRef: BsModalRef;
  private isInEditMode: boolean = false;
  showEditor: boolean = false;

  public accessRSSList = new BehaviorSubject('<div class="happytext">Loading...</div>');

  /** Set in ngOnDestroy. `ngOnInit` subscribes to a root subject after an `await`; if Home was destroyed
   *  while that await was pending, `subSink` has already been released and a late subscription would never
   *  be torn down (AB#1799473). */
  private destroyed = false;

  /** Variable for Clients Only URL */
  private clientOnlyURL: string;

  public homePageUpdate: HomePageUpdate;

  /** Construct Home Page
   * @param authenticationService is the service that manages authentication
   * @param coreService is the service that manages core application functionality
   * @param ptService is the service that manages patient information
   * @param modalService is the service that manages modal pop-ups
   * @param openItemsService is the service that manages open items
   * @param route is the activated route to gather parameters from the url
   * @param router is the router
   * @param toastr is the instance of Toaster Service
   * @param lockingService is the instance of the locking service, necessary to check for locks for various features and instances
   * @param encounterService is the encounter service, needed for getting and setting encounter/discharge data. Passed to navigation.
   */
  constructor(
    private authenticationService: AuthenticationService,
    private coreService: CoreService,
    private ptService: PatientService,
    protected modalService: BsModalService,
    protected openItemsService: OpenitemsService,
    private route: ActivatedRoute,
    protected router: Router,
    private toastr: ToastrService,
    private lockingService: LockingService,
    private encounterService: EncounterService,
    public dashboardService: DashboardService,
    private changeDetector: ChangeDetectorRef,
    public homeService: HomeService,
    protected toastService: ToastNotificationService
  ) {
    super(openItemsService, modalService, router);
  }

  /** Initialize Home Page */
  async ngOnInit() {
    this.midasUser = this.authenticationService.getUser();
    this.subSink.sink = this.homeService.holdLatestHomePage.subscribe((response: HomePageUpdate) =>
      this.setHomePageUpdate(response)
    );

    /** Initialize dashboard data */
    this.dashboardService.setDashboardData();

    // AB#1758635: pill bookkeeping runs **before** the first await, and synchronously.
    // `loadClientOnlyURL` awaits two chained HTTP calls, and `initializePageTracking` ends in
    // `selectItem` on the (hidden) Home pill — which clears `selected` on every *visible* pill.
    // Behind the await that continuation can resolve after the user has already launched another
    // screen (a single Favorites-rail click fits in the window; the 2-3 click mega-menu drill-down
    // does not), so a destroyed Home would deselect the pill of the screen now in the foreground
    // and the footer would show no highlight at all. Nothing here depends on `loadClientOnlyURL`.
    this.initializePageTracking();

    await this.loadClientOnlyURL();

    if (this.midasUser) {
      this.getUserPreferences();
    }
    this.ptService.clearPatient();
    this.ptService.clearLastPatient(); // clear the last patient so that when we're on the home page the patient lookup doesn't show a current patient.
    this.homeService.loadRSSContents(this.midasUser?.Preferences?.Feed?.URL);
    this.homeService.setHomePageDetails(this.midasUser?.Preferences?.DefaultReviewer);
    if (!this.destroyed) {
      this.subSink.sink = this.homeService.holdLatestRSSFeeds.subscribe((latestRSSFeeds) => {
        this.accessRSSList.next(latestRSSFeeds);
      });
    }

    if (this.authenticationService.loggingOut) {
      this.authenticationService.logout();
    }

    if (this.route.snapshot.paramMap.get('AccessGUID')) {
      this.processAccessGUID(this.route.snapshot.paramMap.get('AccessGUID'));
    }
  }

  /** Destroy method clears anything that needs to go away when the page closes */
  ngOnDestroy() {
    this.destroyed = true;
    if (this.bsModalRef) {
      this.bsModalRef.hide();
    }
    this.dashboardService.isLoaded = false;
    // Releases `subSink` (incl. the root `holdLatestRSSFeeds` subscription) and the base-class
    // subscriptions - previously never torn down, so every return to Home pinned the old instance (AB#1799473).
    super.ngOnDestroy();
  }

  /** Get User Preferences
   */
  public getUserPreferences() {
    this.midasUser = this.authenticationService.getUser();
    if (this.midasUser) {
      this.homeService.showRSSFeed = this.midasUser.Preferences.Feed.EnableFeed;
    } else {
      return this.homeService.getUserPreferences().subscribe(
        (response) => {
          this.midasUser.Preferences = response;
          if (this.midasUser) {
            this.homeService.showRSSFeed = this.midasUser.Preferences.Feed.EnableFeed;
          }
        },
        (err) => console.log(err)
      );
    }
  }

  setHomePageUpdate(homePage: HomePageUpdate) {
    this.homePageUpdate = homePage;
  }

  /** initializePageTracking is used to update open items tabs, gather data from session, and set up local variables
   */
  initializePageTracking() {
    this.getOrInitializePill({
      Name: 'Home',
      Description: 'Home',
      Route: '/home',
      componentKey: 'Home',
    });
    // Special case for the homepage - its tab is never visible. Home can be selected by clicking the top level home button.
    this.hideSelf();
  }
  protected getDataToStore() {
    return null;
  }
  /** processAccessGUID - Checks to see if there is an access GUID and if so, queries the database to see if the login information is valid.
   * If so, routes to destination. If not, rejects redirect attempt.
   * @param accessGUID - String - The Hexadecimal GUID from an e-mail (or potential other future project) to securely access features in CM
   */
  private processAccessGUID(accessGUID: string): void {
    this.subSink.sink = this.authenticationService
      .getHyperLinkFromEmailAccessToken(accessGUID)
      .subscribe((GUIDHyperLink) => {
        if (GUIDHyperLink) {
          if (GUIDHyperLink.ErrorMessage) {
            // Pop up error message;
            this.showGUIDLoadError(GUIDHyperLink.ErrorTitle, GUIDHyperLink.ErrorMessage);
          } else if (GUIDHyperLink.FunctionCode) {
            const guidHyperlinkObject = {
              functionCode: GUIDHyperLink.FunctionCode,
              patientOID: GUIDHyperLink.PatientOID || 0,
              encounterOID: GUIDHyperLink.EncounterOID || 0,
              episodeOID: GUIDHyperLink.EpisodeOID || 0,
              nonpatientName: GUIDHyperLink.NonPatientName || '',
              focusOID: GUIDHyperLink.FocusOID || 0,
            } as HyperlinkObject;

            switch (
              new CareManagementFunctions().getFunctionFromFunctionCode(guidHyperlinkObject.functionCode)?.FeatureLevel
            ) {
              case FeatureLevel.Patient:
                this.subSink.sink = this.coreService
                  .userHasSecurityForPatient(guidHyperlinkObject.functionCode, guidHyperlinkObject.patientOID)
                  .subscribe((response) => {
                    // eslint-disable-next-line no-extra-boolean-cast
                    if (!!response) {
                      // There is a message regarding Security For Patient
                      const errMessage =
                        response === 'Invalid patient.'
                          ? 'The item has been deleted or you do not have security to access it.'
                          : response;
                      this.showGUIDLoadError('Cannot Access Link', errMessage ?? 'The item has been deleted.');
                    } else {
                      this.launchFeature(guidHyperlinkObject);
                    }
                  });
                break;
              case FeatureLevel.Encounter:
                this.subSink.sink = this.coreService
                  .userHasSecurityForEncounter(guidHyperlinkObject.functionCode, guidHyperlinkObject.encounterOID, '1')
                  .subscribe((response) => {
                    if (response) {
                      // eslint-disable-next-line no-extra-boolean-cast
                      if (!!response.Message) {
                        const errMessage =
                          response.Message === 'Invalid patient.'
                            ? 'The item has been deleted or you do not have security to access it.'
                            : response.Message;
                        this.showGUIDLoadError('Cannot Access Link', errMessage ?? 'The item has been deleted.');
                      } else {
                        this.launchFeature(guidHyperlinkObject);
                      }
                    }
                  });
                break;
              case FeatureLevel.Employee:
                // EmployeeOID rides the patientOID slot (see CMFunctionsTree.EmployeeHealth/WorkersComp).
                // There is no userHasSecurityForEmployee endpoint — intentionally reuse the patient security
                // check with the EmployeeOID; do not add an Encounter/Episode lookup for this FeatureLevel.
                this.subSink.sink = this.coreService
                  .userHasSecurityForPatient(guidHyperlinkObject.functionCode, guidHyperlinkObject.patientOID)
                  .subscribe((response) => {
                    // eslint-disable-next-line no-extra-boolean-cast
                    if (!!response) {
                      const errMessage =
                        response === 'Invalid patient.'
                          ? 'The item has been deleted or you do not have security to access it.'
                          : response;
                      this.showGUIDLoadError('Cannot Access Link', errMessage ?? 'The item has been deleted.');
                    } else {
                      this.launchFeature(guidHyperlinkObject);
                    }
                  });
                break;
              case FeatureLevel.Episode:
                {
                  // Set additional properties for episode lookup
                  let addlParams;
                  if (guidHyperlinkObject.focusOID > 0) {
                    addlParams = {
                      MatchString: '',
                      Level: this.getFocusLevel(guidHyperlinkObject.functionCode),
                      InquiryMode:
                        this.authenticationService.cmFunctions
                          .getViewFunctions()
                          .findIndex((dbKey) => dbKey === guidHyperlinkObject.functionCode) >= 0,
                    };
                  }
                  if (guidHyperlinkObject.nonpatientName !== '0') {
                    addlParams = {
                      NonPatientName: guidHyperlinkObject.nonpatientName,
                    };
                  }
                  // Focus Process doesn't use sub level security
                  if (
                    guidHyperlinkObject.functionCode === CMFunctionsTree.FocusStudyProcess.IDEdit ||
                    guidHyperlinkObject.functionCode === CMFunctionsTree.FocusStudyProcess.IDView
                  ) {
                    if (
                      this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
                        guidHyperlinkObject.functionCode,
                        true,
                        true
                      )
                    ) {
                      this.launchFeature(guidHyperlinkObject);
                    } else {
                      this.showGUIDLoadError(
                        'Cannot Access Link',
                        'The item has been deleted or you do not have security to access it.'
                      );
                    }
                  } else {
                    if (
                      (guidHyperlinkObject.functionCode === 'URSE' ||
                        guidHyperlinkObject.functionCode === 'URSI' ||
                        guidHyperlinkObject.functionCode === 'BE' ||
                        guidHyperlinkObject.functionCode === 'BI' ||
                        guidHyperlinkObject.functionCode === 'MRE' ||
                        guidHyperlinkObject.functionCode === 'MRI') &&
                      accessGUID
                    ) {
                      this.launchFeature(guidHyperlinkObject);
                    } else {
                      this.subSink.sink = this.coreService
                        .getEpisodes(
                          guidHyperlinkObject.functionCode,
                          guidHyperlinkObject.encounterOID,
                          guidHyperlinkObject.patientOID,
                          this.authenticationService.getUser().OID,
                          guidHyperlinkObject.focusOID,
                          false,
                          addlParams
                        )
                        .subscribe((response) => {
                          let episodeResult = null;

                          if (response?.Episodes) {
                            episodeResult = from(response?.Episodes)
                              .where((episode) => episode.OID === guidHyperlinkObject.episodeOID)
                              .firstOrDefault();
                          }

                          if (!episodeResult?.OID) {
                            this.showGUIDLoadError(
                              'Cannot Access Link',
                              'The item has been deleted or you do not have security to access it.'
                            );
                          } else {
                            // Get the "best" function code the user has access to.
                            let accessFunctionCode = guidHyperlinkObject.functionCode;
                            if (episodeResult.IsSecured) {
                              if (
                                this.authenticationService.allowLookupForSecuredEntry(guidHyperlinkObject.functionCode)
                              ) {
                                accessFunctionCode = this.authenticationService.cmFunctions.getViewFromEdit(
                                  guidHyperlinkObject.functionCode
                                );
                                guidHyperlinkObject.functionCode = accessFunctionCode;
                                this.launchFeature(guidHyperlinkObject);
                              } else {
                                this.showGUIDLoadError(
                                  'Cannot Access Link',
                                  'The item has been deleted or you do not have security to access it.'
                                );
                              }
                            } else {
                              this.launchFeature(guidHyperlinkObject);
                            }
                          }
                        });
                    }
                  }
                }
                break;
              /*
               * `FeatureLevel.System` — and any code this build has no `CMModuleFunction` entry for, whose
               * `FeatureLevel` resolves to `undefined`.
               *
               * Until this existed, both fell out of the switch and the hyperlink did **nothing at all**:
               * no navigation, no message, no console line. A user clicking a rule email's link saw the
               * Home page sit there, with no way to tell a missing permission from a dead link from a bug.
               *
               * It deliberately does **not** call `launchFeature`. That method's own comment — "Any other
               * access will be handled with the Feature Access Guard" — does not hold for System-level
               * codes: no route under `src/cm-system-management/` registers `FeatureAccessGuard` (only
               * `AuthenticationGuard`, in `app-routing.module.ts`), so launching here would open a System
               * Manager admin utility from a client-supplied GUID with no function-security check at all.
               * The three branches above each gate on a `userHasSecurityFor*` call precisely because this
               * one cannot. Nothing is lost by refusing: no System-level code is launchable from a GUID
               * hyperlink today either — this only replaces the silence with the same message every other
               * inaccessible link already shows.
               */
              default:
                this.showGUIDLoadError(
                  'Cannot Access Link',
                  'The item has been deleted or you do not have security to access it.'
                );
                break;
            }
          }
        }
      });
  }

  private getFocusLevel(focusCode: string): FunctionLevel {
    switch (focusCode) {
      case MidasFunctions.FPRE:
      case MidasFunctions.FPRI:
        return FunctionLevel.Process;
      case MidasFunctions.FPE:
      case MidasFunctions.FCI:
        return FunctionLevel.Patient;
      case MidasFunctions.FEE:
      case MidasFunctions.MRE:
      case MidasFunctions.MRI:
        return FunctionLevel.Encounter;
    }
  }

  /**
   * launchFeature navigates to the appropriate feature. Called after checking for presence of data.
   * @param featureObject - HyperlinkObject - A JSON object containing all necessary OID values to navigate to a destination
   */
  private launchFeature(featureObject: HyperlinkObject): void {
    // Any other access will be handled with the Feature Access Guard
    const nv = new Navigation(
      this.toastr,
      this.toastService,
      this.router,
      this.authenticationService,
      this.modalService,
      this.openItemsService,
      this.lockingService,
      this.encounterService
    );
    // GUID navigation is driven by worklist rules, so mark this as a "worklist navigation"
    this.markTraversal();
    if (featureObject.functionCode === MidasFunctions.MRE || featureObject.functionCode === MidasFunctions.MRI) {
      nv.navigate(
        featureObject.functionCode,
        featureObject.patientOID,
        featureObject.encounterOID,
        featureObject.episodeOID,
        featureObject.nonpatientName,
        this.bsModalRef,
        null,
        null,
        featureObject.focusOID
      );
      return;
    }
    if (featureObject.focusOID > 0) {
      // Initialize Focus Form and redirect

      const initParams = {
        PatientOID: featureObject.patientOID,
        EncounterOID: featureObject.encounterOID,
        FormOID: featureObject.focusOID,
        EpisodeOID: featureObject.episodeOID,
        ProviderOID: 0,
        OrganizationOID: 0,
        WorkID: 0,
        InquiryMode:
          this.authenticationService.cmFunctions
            .getViewFunctions()
            .findIndex((dbKey) => dbKey === featureObject.functionCode) >= 0,
      };
      this.subSink.sink = this.coreService.requestUserFormInit(initParams).subscribe((initResponse) => {
        if (initResponse) {
          nv.navigate(
            featureObject.functionCode,
            featureObject.patientOID,
            featureObject.encounterOID,
            featureObject.episodeOID,
            featureObject.nonpatientName,
            this.bsModalRef,
            null,
            { initParams, initResponse },
            featureObject.focusOID
          );
        }
      });
    } else {
      nv.navigate(
        featureObject.functionCode,
        featureObject.patientOID,
        featureObject.encounterOID,
        featureObject.episodeOID,
        featureObject.nonpatientName,
        this.bsModalRef
      );
    }
  }

  /** Show error message derived from a bad GUID Load
   * @param errorTitle - string - The title of the error modal
   * @param errorMessage - string - The message in the error modal
   */
  showGUIDLoadError(errorTitle: string, errorMessage: string) {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: errorTitle,
        message: errorMessage,
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Close', value: 'Close', buttonType: MessageButtonType.primary, action: MessageAction.close },
        ],
      },
      'message-dialog'
    );
    // If coming from a place where modals are closing, we may need to wait out that logic loop.
    setTimeout(() => {
      this.bsModalRef = this.modalService.show(MessageComponent, modalOptions);
    }, 500);
  }

  /** Open RDE in new window */
  openRDE() {
    window.open(this.generateRDEURL(), '_blank');
  }

  /** Open Clients Only Website in new window */
  openCOW() {
    window.open(this.clientOnlyURL, '_blank');
  }

  /** generate RDE URL based on the enviornment config settings.
   If UseAnonymous RDE is true, then navigate the user directly to RDE Entry, else RDE login
  */
  private generateRDEURL(): string {
    let baseHref = window.location.href.substring(0, window.location.href.indexOf('#'));
    return !this.authenticationService.Config?.UseAnonymousRDE ? baseHref + '#/rde/login' : baseHref + '#/rde/login/1';
  }

  /** Create URL for connection to Clients Only Website */
  private async loadClientOnlyURL(): Promise<void> {
    if (this.midasUser && !this.authenticationService.isGuestUser()) {
      let systemInfo = await this.homeService.getSystemInfo().toPromise();
      if (systemInfo) {
        let today: string = formatDate(new Date(), 'MM/dd/yyyy', 'en');

        let token = await this.authenticationService.encryptString(today).toPromise();
        token = token.replace(/[+&]/g, '');
        let baseURL: string = systemInfo?.URLClientsOnly;
        let url: string = `Token=${token}`;

        url = this.midasUser?.Preferences?.ClientsOnlyUsername
          ? `${url}&COUsername=${this.midasUser?.Preferences?.ClientsOnlyUsername}`
          : `${url}&COUsername=`;

        if (
          this.midasUser?.Preferences?.ClientsOnlyPassword &&
          this.midasUser?.Preferences?.ClientsOnlyPassword?.includes('|')
        ) {
          let passwordArray: Array<string> = this.midasUser.Preferences.ClientsOnlyPassword.split('|');
          let tempPassword: string = passwordArray[0];
          let authKey: string = passwordArray[1];
          let initVector: string = passwordArray[2];
          url = `${url}&COPassword=${tempPassword}&AK=${authKey}&IV=${initVector}`;
        } else {
          url = `${url}&COPassword=&AK=&IV=`;
        }

        let encodedURL: string = encodeURIComponent(url);
        this.clientOnlyURL = baseURL + '?' + encodedURL;
      }
    }
  }
}
