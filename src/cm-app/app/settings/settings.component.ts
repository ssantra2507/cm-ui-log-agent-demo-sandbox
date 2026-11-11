import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { DictTerm } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { HelpService } from 'src/cm-help/service/help.service';
import { MidasUser, UserSettings } from 'src/cm-model/public-api';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { AuthenticationService, HomeService, OpenitemsService } from 'src/cm-services/public-api';
import { EmergencyAccessModalComponent } from '../emergency-access/emergency-access-modal.component';

/** Component Declarator for Settings component */
@Component({
  standalone: false,
  // tslint:disable-next-line: component-selector
  selector: 'cm-settings',
  templateUrl: './settings.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./settings.component.scss'],
})

/** Export class for Settings component */
export class SettingsComponent implements OnInit {
  /** Title for modal dialog */
  title = 'Account settings';
  /** Error message */
  settingsMessage = '';
  /** Flag indicating there is an error */
  settingsError = false;
  /** User settings and preferences */
  midasUser: MidasUser;
  /** local copy of user name for Clients Only website */
  clientUserName = '';
  /** local copy of password for Clients Only website */
  clientPassWord = '';
  /** extra copy of password, used when saving new settings */
  tmpPassword = '';
  /** RSS blank */
  rssBlank = '';
  /** Flag indicating whether RSS feed should be displayed */
  showFeed: boolean;
  /** Name of RSS feed (URL) that should be used */
  rssFeed: DictTerm;
  /** Filter parameter for RSS only dictionary lookup */
  RSSFilter = '';
  /** User Settings */
  userSettings: UserSettings = {
    primaryFacility: null,
    defaultId: null,
    defaultReviewer: null,
    enableSpellChecker: true,
    openWorklist: false,
    defaultImageFormat: '',
    expandPatientHeader: true,
    showFavorites: true,
    showReminderNotes: true,
    clientUsername: '',
    clientPassword: '',
    rssFeed: null,
    showFeed: false,
  };

  showRSSChangeMsg = false;

  /** Constructor for current instance
   * @param settingsRef is the modal panel for the settings
   * @param authenticationService is the authentication service used to manage user authentication and preferences
   * @param homeService is another service used to manage user preferences
   * @param patientService is the service used for patient demographics
   * @param helpService is the instance of Help Service.
   * @param commonProperties is the instance of commonPropertiesService
   * @param modalService is the service used to open the Emergency Access confirm modal
   *
   */
  constructor(
    public settingsRef: BsModalRef,
    private authenticationService: AuthenticationService,
    private homeService: HomeService,
    private patientService: PatientService,
    protected helpService: HelpService,
    private commonProperties: CommonPropertiesService,
    private modalService: BsModalService,
    private openitemsService: OpenitemsService
  ) {}

  /** Initialize current instance */
  ngOnInit() {
    this.midasUser = this.authenticationService.getUser();

    // AB#1778217: the cached `midasUser` (sessionStorage, set once at login) never re-syncs with the
    // server on a plain browser refresh, so a permission an admin just revoked (e.g. AllowEmergencyAccess)
    // keeps showing stale here until an actual logout/login. Refresh it from the server every time
    // Settings opens, mirroring the same `loadUser()` wrapper login.component.ts already uses.
    this.authenticationService.loadUser().subscribe((freshUser) => {
      if (freshUser && this.midasUser) {
        this.midasUser.AllowEmergencyAccess = freshUser.AllowEmergencyAccess;
        this.authenticationService.setUser(this.midasUser);
      }
    });

    if (this.midasUser) {
      // Get initial values
      this.userSettings.primaryFacility = this.midasUser.PrimaryFacility;
      this.userSettings.defaultId = this.midasUser.Preferences?.DefaultIDLookup;
      this.userSettings.defaultReviewer = this.midasUser.Preferences?.DefaultReviewer;
      this.userSettings.enableSpellChecker = this.midasUser.Preferences?.CheckSpellingAsYouType;
      this.userSettings.openWorklist = this.midasUser.Preferences?.WorklistStartup;
      this.userSettings.defaultImageFormat = this.midasUser.Preferences?.DefaultImageFormat;
      this.userSettings.expandPatientHeader = this.midasUser.Preferences?.DemoPanelFullHeight;
      this.userSettings.clientUsername = this.midasUser.Preferences?.ClientsOnlyUsername;
      this.userSettings.clientPassword = this.midasUser.Preferences?.ClientsOnlyPassword;

      this.clientUserName = this.midasUser.Preferences.ClientsOnlyUsername;
      this.clientPassWord = this.midasUser.Preferences.ClientsOnlyPassword;

      // Note: the settings below should default to true when they are not defined.
      // They are only assumed to be false when explicitly set to that value.
      this.userSettings.showFavorites = this.commonProperties.getShowFavorites();
      this.userSettings.showReminderNotes = this.commonProperties.getShowReminderNotes();
      this.userSettings.showFeed = this.midasUser.Preferences?.Feed?.EnableFeed;
      this.userSettings.rssFeed = this.midasUser.Preferences?.Feed?.URL;
      this.showFeed = this.midasUser.Preferences.Feed?.EnableFeed;
      this.rssFeed = this.midasUser.Preferences?.Feed?.URL;
    }
  }
  /** Toggle flag that indicates whether RSS feed should be shown */
  ToggleFeed() {
    this.showRSSChangeMsg = true;
    document.getElementById('ConfigSaveButton')?.removeAttribute('disabled');
    if (!this.showFeed) {
      if (this.rssFeed) {
        if (this.rssFeed.OID < 1) {
          document.getElementById('ConfigSaveButton')?.setAttribute('disabled', 'disabled');
        }
      } else {
        document.getElementById('ConfigSaveButton')?.setAttribute('disabled', 'disabled');
      }
    }
  }
  /** Disable the Save button when apprioriate
   * @return boolean flag indicating whether Save button should be disabled
   */
  DisableSaveButton() {
    if (!this.showFeed) {
      return false;
    }
    if (this.rssFeed) {
      if (this.rssFeed.OID > 0) {
        return false;
      }
    } else {
      return true;
    }
    return true;
  }
  /** Close Settings panel */
  close() {
    this.settingsRef.hide();
  }

  /** Label for the Emergency Access tertiary button, toggling with the current session state (AB#1778217).
   * Read from `AuthenticationService` (not a local field) because the Settings modal/component is
   * destroyed and recreated every time it is reopened — a local field would reset to "Activate" every time. */
  emergencyAccessButtonText(): string {
    return this.authenticationService.isEmergencyAccessActive() ? 'End Emergency Access' : 'Activate Emergency Access';
  }

  /** Opens the Activate/End Emergency Access modal, closing Settings first — mirrors legacy's Tools menu
   * Activate/End Emergency Access flow (AB#1778217). The modal applies its own result to
   * `AuthenticationService` on success, so no toggling is needed here.
   * AB#1778217: with any pill still open, Activate/End is blocked — opening the activation form while
   * another form holds a lock/dirty state is not a legacy flow worth reproducing, so this surfaces a
   * dedicated "close your forms first" notice instead of the normal modal. */
  openEmergencyAccess(): void {
    this.close();

    const isActive = this.authenticationService.isEmergencyAccessActive();
    const blocked = this.openitemsService.anyOpenPills();
    const modalOptions = Utilities.getModalOptions<EmergencyAccessModalComponent>(
      { mode: isActive ? 'end' : 'activate', blocked },
      blocked || isActive ? 'emergency-access-end-modal' : 'emergency-access-modal'
    );
    this.modalService.show(EmergencyAccessModalComponent, modalOptions);
  }

  /** Save new settings (may return server-side error message(s))
   * @return handle to service
   */
  async save() {
    if (this.settingsMessage !== '') {
      this.settingsError = true;
      return null;
    }
    this.tmpPassword = this.clientPassWord;
    if (this.clientPassWord !== this.userSettings.clientPassword) {
      this.userSettings.clientPassword = await this.encryptString(this.clientPassWord);
    }
    if (!this.clientUserName) {
      this.clientUserName = '';
    }
    this.userSettings.clientUsername = this.clientUserName;
    this.userSettings.clientPassword = this.tmpPassword;
    let hasChangedFeedURL = true;
    if (this.rssFeed) {
      if (this.midasUser.Preferences?.Feed) {
        if (this.midasUser.Preferences?.Feed?.URL?.OID === this.rssFeed?.OID) {
          hasChangedFeedURL = false;
        }
      }
    }
    if (!this.rssFeed !== !this.midasUser.Preferences.Feed.URL) {
      hasChangedFeedURL = true;
    }

    this.userSettings.rssFeed = this.rssFeed;
    this.userSettings.showFeed = this.showFeed;

    // look in projects\cm-services\src\lib\app\home.service.ts
    return this.homeService.saveHomePreferences(this.userSettings).subscribe((response) => {
      if (response) {
        // The remaining ones are only in local storage
        let sideBarChanged =
          this.commonProperties.getShowFavorites() !== this.userSettings.showFavorites ||
          this.commonProperties.getShowReminderNotes() !== this.userSettings.showReminderNotes;
        this.commonProperties.setShowFavorites(this.userSettings.showFavorites);
        this.commonProperties.setShowReminderNotes(this.userSettings.showReminderNotes);
        this.authenticationService.setUser(this.midasUser);

        if (sideBarChanged) {
          this.authenticationService.setSideBarState(
            this.commonProperties.getShowFavorites() || this.commonProperties.getShowReminderNotes(),
            true
          );
        }
        if (this.rssFeed) {
          if (hasChangedFeedURL) {
            this.homeService.getRSSFeedAddress(this.rssFeed.OID).subscribe((data) => {
              this.midasUser.Preferences.Feed.Address = data;
              this.authenticationService.setUser(this.midasUser);
              this.close();
            });
          } else {
            this.authenticationService.setUser(this.midasUser);
            this.close();
          }
        } else {
          this.midasUser.Preferences.Feed.Address = null;
          this.authenticationService.setUser(this.midasUser);
          this.close();
        }

        this.close();
      }
    });
  }

  /**
   * Loads Help Documentation
   */
  loadHelpDocument() {
    this.helpService.loadHelpDocument('Options_Options');
  }
  /** encrypt the password string
   @param data : Clients only Web site (COW) password.
   This COW password is part of COW User Credentials registration
   */
  private async encryptString(data: string): Promise<string> {
    if (
      this.tmpPassword &&
      this.tmpPassword !== this.midasUser?.Preferences?.ClientsOnlyPassword &&
      this.tmpPassword.length > 0
    ) {
      let result = await this.authenticationService?.encryptCOWString(data).toPromise();
      if (result) {
        this.tmpPassword = result;
      }
    }
    return this.tmpPassword;
  }
}
