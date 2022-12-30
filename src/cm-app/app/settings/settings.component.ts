import { Component, OnInit } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { HelpService } from 'src/cm-help/service/help.service';
import { MidasUser, UserSettings } from 'src/cm-model/public-api';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { AuthenticationService, HomeService } from 'src/cm-services/public-api';

/** Component Declarator for Settings component */
@Component({
  // tslint:disable-next-line: component-selector
  selector: 'cm-settings',
  templateUrl: './settings.component.html',
  styleUrls: ['./settings.component.scss'],
})

/** Export class for Settings component */
export class SettingsComponent implements OnInit {
  /** Title for modal dialog */
  title = 'Settings';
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
  };

  /** Constructor for current instance
   * @param settingsRef is the modal panel for the settings
   * @param authenticationService is the authentication service used to manage user authentication and preferences
   * @param homeService is another service used to manage user preferences
   * @param patientService is the service used for patient demographics
   * @param helpService is the instance of Help Service.
   * @param commonProperties is the instance of commonPropertiesService
   *
   */
  constructor(
    public settingsRef: BsModalRef,
    private authenticationService: AuthenticationService,
    private homeService: HomeService,
    private patientService: PatientService,
    protected helpService: HelpService,
    private commonProperties: CommonPropertiesService
  ) {}

  /** Initialize current instance */
  ngOnInit() {
    this.midasUser = this.authenticationService.getUser();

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
    }
  }

  /** Close Settings panel */
  close() {
    this.settingsRef.hide();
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
    // clientUserName or midasUser.Preferences.ClientsOnlyUsername : email address used in COW User registration
    // tmpPassword or midasUser.Preferences.ClientsOnlyPassword: Encrypted Password used in COW User registration
    this.userSettings.clientUsername = this.clientUserName;
    this.userSettings.clientPassword = this.tmpPassword;
    // look in projects\cm-services\src\lib\app\home.service.ts
    return this.homeService.saveHomePreferences(this.userSettings).subscribe((response) => {
      if (response) {
        this.midasUser.PrimaryFacility = this.userSettings.primaryFacility;
        this.midasUser.Preferences.DefaultIDLookup = this.userSettings.defaultId;
        this.midasUser.Preferences.DefaultReviewer = this.userSettings.defaultReviewer;
        this.midasUser.Preferences.DefaultImageFormat = this.userSettings.defaultImageFormat;
        this.midasUser.Preferences.CheckSpellingAsYouType = this.userSettings.enableSpellChecker;
        this.midasUser.Preferences.WorklistStartup = this.userSettings.openWorklist;
        this.midasUser.Preferences.DemoPanelFullHeight = this.userSettings.expandPatientHeader;
        this.commonProperties.setExpandHeader(this.userSettings.expandPatientHeader);
        this.midasUser.Preferences.ClientsOnlyUsername = this.userSettings.clientUsername;
        this.midasUser.Preferences.ClientsOnlyPassword = this.userSettings.clientPassword;
        this.patientService.expanded = this.userSettings.expandPatientHeader;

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

        this.close();
      }
    });
  }

  /**
   * Loads Help Documentation
   */
  loadHelpDocument() {
    this.helpService.loadHelpDocument('', '', 'CareMgmt');
  }
  /** encrypt the password string
   @param data : Clients only Web site (COW) password.
   This COW password is part of COW User Credentials registration
   */
  private async encryptString(data: string): Promise<string> {
    if (
      this.tmpPassword &&
      this.tmpPassword !== this.midasUser.Preferences.ClientsOnlyPassword &&
      this.tmpPassword.length > 0
    ) {
      let result = await this.authenticationService.encryptString(data).toPromise();
      if (result) {
        this.tmpPassword = result;
      }
    }
    return this.tmpPassword;
  }
}
