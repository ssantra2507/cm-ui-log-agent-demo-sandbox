import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, ViewChild } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { DictTerm } from 'projects/cm-midas-api';
import { HelpService } from 'src/cm-help/service/help.service';
import { SmarTrackCompile } from 'src/cm-model/smarTrackCompile';
import { DashboardService, WidgetOption, WidgetType } from 'src/cm-services/app/dashboard.service';
import { IndicatorWidgetSettingsComponent } from './indicatorWidgetSettings.Component';
import { MidasUser } from 'src/cm-model/public-api';
import { AuthenticationService, HomeService } from 'src/cm-services/public-api';

/** Component Declarator for Settings component */
@Component({
  selector: 'cm-add-widget',
  templateUrl: './addwidget.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})

/** Export class for Settings component */
export class AddWidgetComponent implements OnInit {
  public widgetsList: Array<WidgetOption>;
  public selectedWidgetType: WidgetType;
  public selectedWidgetOptions: unknown;
  public formSaved = false;
  private rssFeed: DictTerm;
  public widgetSettingModel: SmarTrackCompile;
   /** object holding user's preferences */
   midasUser: MidasUser;
   /** local copy of user name for Clients Only website */
   clientUsername = '';
   /** local copy of password for Clients Only website */
   clientPassword = '';
   /** extra copy of password, used when saving new settings */
   tmpPassword = '';
   /** RSS blank */
   rssBlank = '';
   /** Flag indicating whether RSS feed should be displayed */
   showFeed: boolean;
   /** Filter parameter for RSS only dictionary lookup */
   RSSFilter = '';

  @ViewChild(IndicatorWidgetSettingsComponent) indicatorWidgetSetting: IndicatorWidgetSettingsComponent;

  constructor(
    private settingsRef: BsModalRef,
    private helpService: HelpService,
    private dashboardService: DashboardService,
    private changeDetector: ChangeDetectorRef,
    private authenticationService: AuthenticationService,
    private homeService: HomeService,
  ) {}

  /** Initialize current instance */
  ngOnInit() {
    this.midasUser = this.authenticationService.getUser();
    if (this.midasUser && this.midasUser?.Preferences) {
      this.clientUsername = this.midasUser?.Preferences?.ClientsOnlyUsername;
      this.clientPassword = this.midasUser?.Preferences?.ClientsOnlyPassword;
      this.rssFeed = this.midasUser?.Preferences?.Feed?.URL;
      this.showFeed = this.midasUser?.Preferences?.Feed?.EnableFeed;
    }
    this.widgetsList = this.dashboardService.getWidgetsList();
    if (this.selectedWidgetOptions) {
      this.widgetSettingModel = this.selectedWidgetOptions;
    }
  }

  /** Close Settings panel */
  public close(): void {
    this.settingsRef.hide();
  }

  public save() {
    this.tmpPassword = this.clientPassword;
    if (
      this.tmpPassword &&
      this.tmpPassword !== this.midasUser.Preferences.ClientsOnlyPassword &&
      this.tmpPassword.length > 0
    ) {
      this.authenticationService.encryptString(this.tmpPassword).subscribe((result) => {
        this.tmpPassword = result;
      });
    }
    if (!this.clientUsername) {
      this.clientUsername = '';
    }

    let hasChangedFeedURL = true;
    if (this.rssFeed) {
      if (this.midasUser.Preferences.Feed) {
        if (this.midasUser.Preferences.Feed.URL.OID === this.rssFeed.OID) {
          hasChangedFeedURL = false;
        }
      }
    }
    if (!this.rssFeed !== !this.midasUser.Preferences.Feed.URL) {
      hasChangedFeedURL = true;
    }

    return this.homeService
      .saveUserPreferences(this.showFeed, this.rssFeed, this.clientUsername, this.tmpPassword)
      .subscribe(
        () => {
          // refresh home page...
          this.midasUser.Preferences.ClientsOnlyUsername = this.clientUsername;
          this.midasUser.Preferences.ClientsOnlyPassword = this.tmpPassword;
          this.midasUser.Preferences.Feed.EnableFeed = this.showFeed;
          this.midasUser.Preferences.Feed.URL = this.rssFeed;
          if (this.rssFeed) {
            if (hasChangedFeedURL) {
              this.homeService.getRSSFeedAddress(this.rssFeed.OID).subscribe((data) => {
                this.midasUser.Preferences.Feed.Address = data;
                this.authenticationService.setUser(this.midasUser);
                location.reload();
                this.close();
              });
            } else {
              this.authenticationService.setUser(this.midasUser);
              location.reload();
              this.close();
            }
          } else {
            this.midasUser.Preferences.Feed.Address = null;
            this.authenticationService.setUser(this.midasUser);
            location.reload();
            this.close();
          }
        },
        (err) => {
          console.log(err.message);
          this.close();
        }
      );
  }

  /** Loads Help Documentation*/

  public loadHelpDocument(): void {
    this.helpService.loadHelpDocument('', '', 'CareMgmt');
  }
  /** Validates the Widget Setting form and disable the OK button if the Widget Setting Form is  not Valid */
  public disableOK(): boolean {
    if (this.selectedWidgetType === null || this.selectedWidgetType === undefined) {
      return true;
    } else if (
      this.selectedWidgetType === 'IndicatorWidgetComponent' &&
      !this.indicatorWidgetSetting?.widgetSettingForm?.touched
    ) {
      return true;
    } else if (this.indicatorWidgetSetting?.widgetSettingForm?.status === 'INVALID') {
      return true;
    }
  }
  /** Monitor the Widget Type Selector to disable Ok button if the widget setting form is not valid  */
  public onWidgetTypeChange() {
    this.changeDetector.detectChanges();
    this.disableOK();
  }
    /** Toggle flag that indicates whether RSS feed should be shown */
    ToggleFeed() {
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
}
