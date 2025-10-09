import { HttpClient } from '@angular/common/http';
import { Injectable, SecurityContext } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import {
  CoreService,
  DictTerm,
  HomePageUpdate,
  HomeService as ApiHomeService,
  MidasPlusProduct,
  MsgBoardLogOnMessages,
  ReminderNoteUserNotes,
  SystemInfo,
  UserPreferences,
} from 'projects/cm-midas-api';
import { BehaviorSubject, Observable } from 'rxjs';
import { ReminderNote, UserSettings } from 'src/cm-model/public-api';
import { xmlParse, xsltProcess } from 'xslt-processor';
import { AuthenticationService } from '../core/authentication.service';
import { CommonPropertiesService } from '../core/common-properties.service';

/** Injectable declarator for the home service */
@Injectable({
  providedIn: 'root',
})

/** Export class for the home service */
export class HomeService {
  /** private worklist label accessible via getters and setters */
  private workListLabel = '';
  /** private worklist button shown accessible via getters and setters */
  private showWorklistButton = false;
  public holdLatestRSSFeeds = new BehaviorSubject('<div class="happytext">Loading...</div>');
  public holdLatestHomePage = new BehaviorSubject(null);
  /** Notifications Indicator */
  public notificationIndicatorOn: boolean = false;
  /** Active Header Icon - Defaults to Favorites if sidebar is active */
  public activeIcon: string = this.authenticationService.getSideBarState() ? 'Favorites' : '';
  /** Flag indicating whether RSS info should be displayed */
  public showRSSFeed: boolean;
  public sidebarRSSFeedOn: boolean = false;

  /** Constructor for current instance
   */
  constructor(
    private apiHomeService: ApiHomeService,
    private apiCoreService: CoreService,
    private http: HttpClient,
    private authenticationService: AuthenticationService,
    private sanitizer: DomSanitizer,
    private commonProperties: CommonPropertiesService
  ) {}

  /** Get System Info
   * @return HTTP get object
   */
  public getSystemInfo(): Observable<SystemInfo> {
    return this.apiCoreService.getSystemInfo(MidasPlusProduct.CareMgmt, require('../../../package.json').version);
  }

  /** Get IP Address of the Machine
   * @return IP Address of the Machine
   */
  public getIPAddress(): Observable<string> {
    return this.apiCoreService.getUserIPAddress();
  }
  /** Get Board Messages
   * @return HTTP get object
   */
  public getBoardMessages(): Observable<MsgBoardLogOnMessages> {
    return this.apiHomeService.getMessageBoardMessages();
  }

  /** Get User Preferences
   * @return HTTP get object
   */
  public getUserPreferences(): Observable<UserPreferences> {
    return this.apiHomeService.getPreferences();
  }

  /** Set User Preferences
   * @param userPreferences is the midas user preference
   */
  public setUserPreferences(userPreferences: UserPreferences): Observable<boolean> {
    return this.apiHomeService.setPreferences(userPreferences);
  }

  /** Save User Preferences
   * @param clientUsername is the username for the Clients Only website
   * @param clientPassword is the (encrypted) password for the Clients Only website
   */
  public saveUserCOWPreferences(clientUsername: string, clientPassword: string): Observable<boolean> {
    const midasUser = this.authenticationService.getUser();

    midasUser.Preferences.ClientsOnlyUsername = clientUsername;
    midasUser.Preferences.ClientsOnlyPassword = clientPassword;

    this.commonProperties.setMidasUser(midasUser);

    return this.apiHomeService.setPreferences(midasUser.Preferences);
  }

  /** Save User Preferences
   * @param UserSettings is a valid user settings object.
   */
  public saveHomePreferences(userSettings: UserSettings): Observable<boolean> {
    const midasUser = this.authenticationService.getUser();
    if (!midasUser) {
      return null;
    }
    midasUser.PrimaryFacility = userSettings?.primaryFacility;
    midasUser.Preferences.DefaultIDLookup = userSettings?.defaultId;
    midasUser.Preferences.DefaultReviewer = userSettings?.defaultReviewer;
    midasUser.Preferences.CheckSpellingAsYouType = userSettings?.enableSpellChecker;
    midasUser.Preferences.WorklistStartup = userSettings?.openWorklist;
    midasUser.Preferences.DefaultImageFormat = userSettings?.defaultImageFormat;
    midasUser.Preferences.DemoPanelFullHeight = userSettings?.expandPatientHeader;
    midasUser.Preferences.ClientsOnlyUsername = userSettings?.clientUsername;
    midasUser.Preferences.ClientsOnlyPassword = userSettings?.clientPassword;
    if (!midasUser.Preferences.Feed) {
      midasUser.Preferences.Feed = {
        EnableFeed: false,
        Address: '',
        URL: { OID: 0, Name: '', Code: '' },
      };
    }
    midasUser.Preferences.Feed.EnableFeed = userSettings?.showFeed;
    midasUser.Preferences.Feed.URL = userSettings?.rssFeed;

    const PrimaryFacility = midasUser.PrimaryFacility;
    const allPreferences = { ...midasUser.Preferences, PrimaryFacility };
    this.setHomePageDetails(midasUser.Preferences.DefaultReviewer);

    this.commonProperties.setMidasUser(midasUser);

    return this.apiHomeService.setPreferences(allPreferences);
  }

  /** getReminderNotes calls into the home service and retrieves the Reminder Notes.
   * @return Reminder Notes obervable (HTTP Get)
   */
  public getReminderNotes(): Observable<ReminderNoteUserNotes> {
    return this.apiHomeService.getReminderNotes();
  }

  /** getRSSContents gets the RSS Feed Contents and transforms them using the RSS XSLT */
  public async getRSSContents(dictionary: DictTerm): Promise<string> {
    const tUser = this.authenticationService.getUser();
    let feedOid = dictionary ? dictionary.OID : tUser?.Preferences?.Feed?.URL?.OID;
    if (feedOid) {
      try {
        let data = await this.apiHomeService.getUserRSSFeed(feedOid).toPromise();

        let xslt = await this.getWebContent('assets/RSS.xslt').toPromise();

        let tParsed = xsltProcess(xmlParse(data), xmlParse(xslt));
        tParsed = tParsed.replace(/&lt;/g, '<');
        tParsed = tParsed.replace(/<a /g, '<a target="_blank" ');
        tParsed = tParsed.replace(/&gt;/g, '>');
        tParsed = tParsed.replace(/&amp;/g, '&');
        this.updateLatestRSSFeeds(this.sanitizer.sanitize(SecurityContext.HTML, tParsed));
        return this.sanitizer.sanitize(SecurityContext.HTML, tParsed);
      } catch {
        this.updateLatestRSSFeeds(
          '<div class="rsswarning">Failed to load News Service.</div><div class="errordetails"></div>'
        );
        return '<div class="rsswarning">Failed to load News Service.</div><div class="errordetails"></div>';
      }
    } else {
      this.updateLatestRSSFeeds(
        '<div class="rsswarning">RSS feed is not configured.</div><div class="errordetails"></div>'
      );
      return '<div class="rsswarning">RSS feed is not configured.</div><div class="errordetails"></div>';
    }
  }

  /** Gets the content of a webpage
   * @param address - The website URL for the webpage to gather content from.
   * @return Text for URL.
   */
  private getWebContent(address) {
    return this.http.get(address, { responseType: 'text' });
  }

  /** Delete one Reminder Note
   * @param noteOID - number - The OID value of the note to delete
   * @return observable with success/fail value for DB deletion
   */
  public deleteReminderNote(noteOID: number): Observable<boolean> {
    return this.apiHomeService.deleteReminderNote(noteOID);
  }

  /** Save one Reminder Note
   * @param note - ReminderNote - The OID value of the note to save
   * @return observable with success/fail value for DB save
   */
  public saveReminderNote(note: ReminderNote): Observable<boolean> {
    return this.apiHomeService.setReminderNote({
      Message: note.Message,
      Subject: note.Subject,
      NoteOID: note.OID,
    });
  }

  /** Method to get Worklist Label
   * @return string containing worklist label value
   */
  public getWorkListLabel(): string {
    return this.workListLabel;
  }

  /** Method to get Worklist Button Shown
   * @return boolean determining whether or not to show the worklist button.
   */
  public worklistButtonShown(): boolean {
    return this.showWorklistButton;
  }

  /** Method to update service variables for Home and Menu services for syncing details across
   *  Home Page, Header, and Side Bar components.
   * @param DefaultReviewer is the user's default reviewer property
   */
  setHomePageDetails(DefaultReviewer: DictTerm) {
    this.getHomePageUpdate(DefaultReviewer?.OID).subscribe((response) => {
      // Update HomePage Observable
      this.holdLatestHomePage.next(response);
      // Update Menu Service Notification Indicator
      this.setNotificationIndicator(response);
      // Update Worklist Message Label and Button
      this.workListLabel = '';
      this.showWorklistButton = false;
      if (response.HasWorklistEntries?.HasDefaultReviewer) {
        if (response.HasWorklistEntries?.HasEntries) {
          this.workListLabel = 'You have worklist entries.';
          this.showWorklistButton = true;
        } else {
          this.workListLabel = 'You do not have worklist entries.';
        }
      } else {
        this.workListLabel = 'No default reviewer assigned.';
      }
    });
  }

  /** Method to get homepage update
   * @param reviewerOID - number - The OID for a reviewer
   * @param product - MidasPlusProduct - The Product to get updates for. Defaults to 'CareMgmt'
   * @return observable with homepage data
   */
  public getHomePageUpdate(
    reviewerOID: number = 0,
    product: MidasPlusProduct = 'CareMgmt'
  ): Observable<HomePageUpdate> {
    return this.apiHomeService.getHomePage(reviewerOID, product);
  }

  // /** getDashboards calls into the home service and retrieves the Dashboards for session user.
  //  * @return UIUXDashboardList obervable (HTTP Get)
  //  */
  // public getDashboards(): Observable<UIUXDashboardList> {
  //   return this.apiHomeService.getDashboards();
  // }

  // /** Save Dashboard
  //  * @param UIUXDashboardsDashboard - The instance of dashboard object to save
  //  * @return observable with success/fail value for DB deletion
  //  */
  // public setDashboard(dashboard: UIUXDashboardsDashboard): Observable<string> {
  //   return this.apiHomeService.setDashboard(dashboard);
  // }

  // /** Rename Dashboard
  //  * @param dashboardOID - number - The OID value of the dashboard to rename
  //  * @param newTitle - string - The new title of the dashboard
  //  * @return observable with success/fail value for DB deletion
  //  */
  // public renameDashboard(dashboardOID: number, newTitle: string): Observable<string> {
  //   return this.apiHomeService.renameDashboard(dashboardOID, newTitle);
  // }

  // /** Delete Dashboard
  //  * @param dashboardOID - number - The OID value of the dashboard to delete
  //  * @return observable with success/fail value for DB deletion
  //  */
  // public deleteDashboard(dashboardOID: number): Observable<string> {
  //   return this.apiHomeService.deleteDashboard(dashboardOID);
  // }
  /** Save User Preferences
   * @param showFeed Flag indicating whether RSS feed should be displayed
   * @param rssFeed object containing URL for RSS feed
   * @param clientUsername is the username for the Clients Only website
   * @param clientPassword is the (encrypted) password for the Clients Only website
   * @return HTTP post object
   */
  public saveUserPreferences(
    showFeed: boolean,
    rssFeed: DictTerm,
    clientUsername: string,
    clientPassword: string
  ): Observable<boolean> {
    const midasUser = this.authenticationService.getUser();
    if (!midasUser.Preferences.Feed) {
      midasUser.Preferences.Feed = {
        EnableFeed: false,
        Address: '',
        URL: { OID: 0, Name: '', Code: '' },
      };
    }
    midasUser.Preferences.Feed.EnableFeed = showFeed;
    midasUser.Preferences.Feed.URL = rssFeed;
    midasUser.Preferences.ClientsOnlyUsername = clientUsername;
    midasUser.Preferences.ClientsOnlyPassword = clientPassword;
    return this.apiHomeService.setPreferences(midasUser.Preferences);
  }

  /** getRSSFeedAddress calls into the home service and retrieves the url of the feed.
   * @param feedOID - number - The OID value of the feed in the DB.
   * @return observable for feed address
   */
  public getRSSFeedAddress(feedOID: number): Observable<string> {
    return this.apiHomeService.getUserDefnRSSFeedAddress(feedOID);
  }

  /** getRSSContents gets the RSS Feed Contents and transforms them using the RSS XSLT */
  public loadRSSContents(selectedRSSData) {
    this.getRSSContents(selectedRSSData);
  }

  updateLatestRSSFeeds(RSSFeeds) {
    this.holdLatestRSSFeeds.next(RSSFeeds);
  }

  /** Show RSS Feed in sidebar */
  sidebarToggleRSSFeed() {
    this.sidebarRSSFeedOn = !this.sidebarRSSFeedOn;
    this.authenticationService.setSideBarState(this.sidebarRSSFeedOn, true);
  }

  updateLatestHomePage(HomePage) {
    this.holdLatestHomePage.next(HomePage);
  }

  /** setNotificationIndicator sets notification indicator for highlighting notification icon in header
   * @param HomePageUpdate object
   */
  public setNotificationIndicator(homePageUpdate: HomePageUpdate): void {
    this.notificationIndicatorOn =
      homePageUpdate?.HasWorklistEntries?.HasEntries || homePageUpdate?.MessageBoardMessages?.Messages?.length > 0
        ? true
        : false;
  }

  /** getNotificationIndicator gets notification indicator for highlighting notification icon in header */
  public getNotificationIndicator(): boolean {
    return this.notificationIndicatorOn;
  }
}
