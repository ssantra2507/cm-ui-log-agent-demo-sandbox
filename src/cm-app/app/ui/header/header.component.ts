import { formatDate } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  OnDestroy,
  OnInit,
  Output,
  ViewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { TooltipDirective } from 'ngx-bootstrap/tooltip';
import { MegaMenuItem, MenuItem, PrimeIcons } from 'primeng/api';
import { MidasAuthType, SecurityDefn } from 'projects/cm-midas-api';
import { MAX_WINDOW_WIDTH_IPAD, Utilities } from 'src/cm-core/classes/utilities';
import { HelpService } from 'src/cm-help/service/help.service';
import { DesktopIconService, HostOS } from 'src/cm-integration/service/desktop-icon.service';
import { MidasUser } from 'src/cm-model/public-api';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { LocalStorageService } from 'src/cm-services/core/local-storage.service';
import { MenuService } from 'src/cm-services/core/menu.service';
import { RdeService } from 'src/cm-services/core/rde.service';
import { AuthenticationService, HomeService, LogoutReason } from 'src/cm-services/public-api';
import { SubSink } from 'subsink';
import { IndexDbService } from 'src/cm-form-definition/form-definition/formdefinition/service/index-db.service';
import { AboutComponent } from '../../about/about.component';
import { ChangepasswordComponent } from '../../changepassword/changepassword.component';
import { SettingsComponent } from '../../settings/settings.component';

/** component declaration for the header component */
@Component({
  selector: 'app-header',
  templateUrl: './header.component.html',
  styleUrls: ['./header.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})

/** header component class.  This component manages the top toolbar for the application */
export class HeaderComponent implements OnInit, AfterViewInit, OnDestroy {
  /** sidebarTogglerClicked is an output method which is emitted so that the application can handle updated
   * sidebar expanded behavior.
   */
  @Output() sidebarTogglerClicked = new EventEmitter<boolean>();
  /** viewChild for hiding tooltip for ipad at resolution below 800px */
  @ViewChild('ipadToolTip', { static: false }) public tooltip: TooltipDirective;
  /** bsModalRef is the reference to the Bootstrap Modal used for things like messages, change password, patient lookup */
  private bsModalRef: BsModalRef;
  /** midasUser is the currently logged in user */
  private midasUser: MidasUser;
  /** array of menuitemsRight for the menubar  */
  public menuItemsRight: MenuItem[];
  /** array of menuitemsRight for the menubar - RDE and Focus Unauth Only  */
  public menuItemsRightRDE: MenuItem[];
  /** array of menuitemsCenter for the menubar  */
  private menuItemsCenter: MenuItem[];
  /** array of items for the megaMenu */
  private megaMenuItems: MegaMenuItem[];
  /** array of items for the megaMenu - System Management */
  private megaMenuSMItems: MegaMenuItem[];
  /** Variable for getting initial innerwidth of the window */
  private windowWidth: number;

  public subRightAlignCss: string = 'd-flex flex-row-reverse sub-right-align';

  private isWindows: boolean =
    this.desktopIconService.getOS(window.navigator.userAgent, window.navigator.platform) === HostOS.Windows;

  private urlWithToken = '';
  private subSink = new SubSink();

  /** Variable for Clients Only URL */
  private clientOnlyURL: string;
  /** Remining time to display in header */
  public timeoutDisplay: string;

  private deleteDashboardMenu: MenuItem;
  /** homePageMaintenanceAccess is a boolean to determine whether or not the user should have access to home page maintenance */
  homePageMaintenanceAccess: boolean;

  /** constructor for the header component
   */
  constructor(
    public authenticationService: AuthenticationService,
    public rdeService: RdeService,
    private homeService: HomeService,
    private modalService: BsModalService,
    private router: Router,
    private menuService: MenuService,
    private commonProperties: CommonPropertiesService,
    private helpService: HelpService,
    private desktopIconService: DesktopIconService,
    private localStorage: LocalStorageService,
    private dashboardService: DashboardService,
    private changeDetector: ChangeDetectorRef,
    public formDefinitionservice: FormDefinitionService,
    private indexDbService: IndexDbService
  ) {}

  /** initialization routine for the header
   *  this function gets the user's password information and also starts the menubar functionality
   */
  async ngOnInit() {
    this.windowWidth = window.innerWidth;
    this.midasUser = this.authenticationService.getUser();
    this.indexDbService.deleteAllDataBase();

    await this.loadClientOnlyURL();

    // Get Menu Structure and Filter based on permissions
    this.menuService.securityFilterMenus();
    // Set Menus (standard)
    this.setMenuItems();
    // Set Mega Menus
    this.megaMenuItems = this.menuService.getMegaMenuItems();
    this.megaMenuSMItems = this.menuService.getMegaMenuSMItems();

    this.homePageMaintenanceAccess = this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
      'HPM',
      true,
      false,
      true,
      false
    );
    this.subSink.sink = this.authenticationService.integrationToken$.subscribe((url) => {
      this.urlWithToken = url;
      if (this.urlWithToken?.length > 0) {
        window.location.assign(this.urlWithToken);
        this.authenticationService.clearToken();
      }
    });

    this.subSink.sink = this.rdeService.remainingTime.subscribe((display) => {
      this.timeoutDisplay = display;
      this.changeDetector.detectChanges();
    });

    // this.subSink.sink = this.dashboardService.activeDashboardChanged.subscribe((dashboard) => {
    //   this.menuItemsCenter[0].label = dashboard.Title;
    //   this.menuItemsCenter[0].id = dashboard.OID.toString();
    //   this.deleteDashboardMenu.disabled = this.dashboardService.dashboards.length <= 1;
    // });

    this.subSink.sink = this.authenticationService.sideBarVisibilityChanged.subscribe(() => {
      this.changeDetector.detectChanges();
    });

    this.changeDetector.detectChanges();
  }

  /**
   * ngAfterViewInit - to perform actionafter view init
   */
  public ngAfterViewInit(): void {
    //adding eventlistiner on mouse leave to remove active class from submenu added through defaultSubMenuAction
    if (!this.isIPadScreen)
      document.querySelectorAll('li.p-menuitem.p-menu-parent').forEach((submenu) => {
        submenu.addEventListener('mouseleave', () => {
          submenu.classList.remove('p-menuitem-active');
        });
      });
  }

  /** Getter for evaluatiing if it's a Ipad screen size */
  public get isIPadScreen(): boolean {
    return this.windowWidth < MAX_WINDOW_WIDTH_IPAD;
  }

  /** Destroy method clears anything that needs to go away when the page closes */
  ngOnDestroy() {
    if (this.bsModalRef) {
      this.bsModalRef.hide();
    }

    this.subSink.unsubscribe();
  }

  /** sidebar toggler change event, fires when the sidebar is expanded or collapsed */
  public sidebarTogglerChange(): void {
    this.sidebarTogglerClicked.emit(true);
    this.formDefinitionservice.triggerClassToggleFav();
    if (this.windowWidth < MAX_WINDOW_WIDTH_IPAD) {
      this.tooltip.hide();
    }
  }

  /** opens the change password dialog
   * @param passwordInfoPassed is the password information object which will be used in the change password dialog.
   */
  private openChangePassword(passwordInfoPassed: SecurityDefn): void {
    const modalOptions = Utilities.getModalOptions<ChangepasswordComponent>(
      {
        title: 'Change Password - ' + this.midasUser.Code,
        passwordInfo: passwordInfoPassed,
      },
      'change-password-modal'
    );
    this.bsModalRef = this.modalService.show(ChangepasswordComponent, modalOptions);
  }

  /** opens the Settings dialog */
  private openSettings(): void {
    const modalOptions = Utilities.getModalOptions<SettingsComponent>(
      {
        title: 'Settings',
      },
      'home-settings-modal'
    );
    this.bsModalRef = this.modalService.show(SettingsComponent, modalOptions);
  }

  /** opens the About dialog */
  private openAbout(): void {
    const modalOptions = Utilities.getModalOptions<AboutComponent>(
      {
        title: 'About Midas Care Management',
      },
      'home-about-modal'
    );
    this.bsModalRef = this.modalService.show(AboutComponent, modalOptions);
  }

  /** Determine whether the side panel should be shown or not */
  public sideBarEnabled(): boolean {
    return this.commonProperties.getShowFavorites() || this.commonProperties.getShowReminderNotes();
  }

  /** setMenuItems takes the old entry arrays and puts them into something the MenuBar can understand */
  private setMenuItems(): void {
    // Center HEADER Menu
    //  Show Active Dashboard in Header Menu
    this.menuItemsCenter = [
      {
        label: 'Home',
        styleClass: 'text-center  no-drop-down',
        icon: this.isIPadScreen ? 'fa fa-home' : '',
        routerLink: '/home',
        items: [],
      },
    ];
    // //  List All Dashboards in Sub Menu
    // if (this.dashboardService.dashboards?.length > 0) {
    //   for (let dashboard of this.dashboardService.dashboards) {
    //     this.menuItemsCenter[0].items.push({
    //       label: dashboard.Title,
    //       id: dashboard.OID.toString(),
    //       command: () => {
    //         this.dashboardService.activeDashboard = dashboard;
    //       },
    //       routerLink: '/home',
    //     });
    //   }
    // }

    // this.menuItemsCenter[0].items.push({
    //   separator: true,
    // });

    // this.menuItemsCenter[0].items.push({
    //   label: 'New Dashboard',
    //   command: () => {
    //     let newDashboardName = prompt('Enter name for new dashboard');
    //     if (newDashboardName && !this.dashboardService.dashboards.find((d) => d.Title === newDashboardName)) {
    //       let newDashboard = this.dashboardService.addDashboard(newDashboardName);
    //       this.menuItemsCenter[0].items?.unshift({
    //         label: newDashboardName,
    //         id: newDashboard.OID.toString(),
    //         command: () => {
    //           this.dashboardService.activeDashboard = newDashboard;
    //         },
    //       });
    //     }
    //   },
    // });

    // this.menuItemsCenter[0].items.push({
    //   label: 'Rename Dashboard',
    //   command: () => {
    //     let newDashboardName = prompt('Enter new name for the dashboard');
    //     if (newDashboardName && !this.dashboardService.dashboards.find((d) => d.Title === newDashboardName)) {
    //       this.menuItemsCenter[0].label = newDashboardName;
    //       this.menuItemsCenter[0].items.find((mi) => mi.label === this.dashboardService.activeDashboard.Title).label =
    //         newDashboardName;
    //       this.dashboardService.renameDashboard(newDashboardName);
    //     }
    //   },
    // });

    // this.deleteDashboardMenu = {
    //   label: 'Delete Active Dashboard',
    //   disabled: this.dashboardService?.dashboards?.length <= 1,
    //   command: () => {
    //     let dashboardToRemove = this.dashboardService.activeDashboard;
    //     if (confirm(`Are you sure you want to delete dashboard ${dashboardToRemove.Title}?`)) {
    //       this.dashboardService.deleteDashboard(dashboardToRemove);
    //       this.menuItemsCenter[0].items.splice(
    //         this.menuItemsCenter[0].items.findIndex((mi) => mi.label === dashboardToRemove.Title),
    //         1
    //       );
    //     }
    //   },
    // };
    // // Push DELETE item manually to allow disabled attribute to update dynamically
    // this.menuItemsCenter[0].items.push(this.deleteDashboardMenu);

    if (this.authenticationService.hasFunctionOrWorklistFunctionSecurity('STW', true)) {
      this.menuItemsCenter = this.menuItemsCenter.concat({
        label: 'Worklist',
        icon: this.isIPadScreen ? 'fa fa-tasks' : '',
        styleClass: 'text-center no-drop-down',
        routerLink: ['/worklist'],
        items: [],
      });
    }

    // Right HEADER Menu - Care Management
    this.menuItemsRight = [
      {
        icon: PrimeIcons.ANGLE_DOUBLE_DOWN,
        styleClass: 'no-content',
        items: [
          {
            label: 'CM Desktop',
            visible: this.isWindows && !this.authenticationService.Config.DisableDesktopIntegration,
            command: () => {
              if (this.enableDownloadPlugin()) {
                this.openDesktopCM();
              } else {
                this.downloadRegFile();
              }
            },
          },
          {
            label: 'RDE',
            url: this.generateRDEURL(),
            target: '_blank',
          },
          {
            label: 'Midas Clients Only Website',
            url: this.clientOnlyURL,
            target: '_blank',
          },
        ],
      },
      {
        visible: this.sideBarEnabled(),
        label: '',
        icon: PrimeIcons.STAR,
        tooltip: 'Toggle Side Bar',
        command: () => {
          this.sidebarTogglerChange();
        },
      },
      {
        label: '',
        icon: PrimeIcons.QUESTION_CIRCLE,
        tooltip: 'Show Online Help',
        command: () => {
          this.helpService.loadHelpDocument('');
        },
      },
      {
        label: this.getUserInitials(this.authenticationService.getUser()?.Name),
        styleClass: 'p-menuitem-showdrop text-center account-border-circle display-account-logo',
        items: [
          {
            label: this.authenticationService.getUser()?.Name,
            styleClass: 'account-user-name',
          },
          {
            label: 'Settings',
            command: () => {
              this.openSettings();
            },
          },
          {
            label: 'About',
            command: () => {
              this.openAbout();
            },
          },
          {
            label: 'Logout',
            command: () => {
              this.authenticationService.logoutCheck();
            },
          },
        ],
      },
    ];
    this.authenticationService.getAuthType().subscribe((authType) => {
      console.log('authType', authType);
      if (authType === MidasAuthType.CMU) {
        this.menuItemsRight[3]?.items?.splice(1, 0, {
          label: 'Change Password',
          command: () => {
            this.authenticationService.getPasswordInfo().subscribe((response) => {
              this.openChangePassword(response);
            });
          },
        });
      }
    });

    // No menu items for RDE / Focus (Unauthenticated)
    this.menuItemsRightRDE = [];
    // Unless authenticated as a non-guest user (RDE Only)
    if (this.authenticationService.isGuestUser() === false) {
      this.menuItemsRightRDE = [
        {
          label: this.getUserInitials(this.authenticationService.getUser()?.Name),
          styleClass: 'p-menuitem-showdrop text-center account-border-circle display-account-logo',
          items: [
            {
              label: this.authenticationService.getUser()?.Name,
              styleClass: 'account-user-name',
            },
            {
              label: 'Logout',
              command: () => {
                this.authenticationService.logout(LogoutReason.Manual);
              },
            },
          ],
        },
      ];
    }
  }

  /** handles the click event of the appTitle link */
  public appTitleClicked(event: Event): void {
    event.preventDefault();
    if (this.authenticationService.isAppModeCM()) {
      this.router.navigate(['/home']);
    } else {
      this.authenticationService.logout(LogoutReason.Manual);
    }
  }

  /** handles the click event of sidebar's outside click */
  public outSideClick(): void {
    if (this.windowWidth < MAX_WINDOW_WIDTH_IPAD && this.authenticationService.getSideBarState()) {
      this.sidebarTogglerClicked.emit(false);
    }
  }

  /**
   * Determine whether to show and enable the Download Plugin (To download the Registry script) message
   * @returns true if the User already downloaded the registry script and that setting is
   *  stored in local Storage, othewise returns false. If true, We will not show the Download Plug in Message again
   */
  private enableDownloadPlugin(): boolean {
    return this.localStorage.getItemAsValue<boolean>('DownloadPlugin', false);
  }

  /**
   * Open the Legacy desktop CM application
   */
  private openDesktopCM(): void {
    this.urlWithToken = '';
    this.authenticationService.generateToken();
  }

  /**
   * Download Registry script File
   */
  private downloadRegFile(): void {
    this.desktopIconService.downloadRegFile();
  }

  /** Create URL for connection to Clients Only Website */
  private async loadClientOnlyURL(): Promise<void> {
    if (this.midasUser && !this.authenticationService.isGuestUser()) {
      let systemInfo = await this.homeService.getSystemInfo().toPromise();
      if (systemInfo) {
        let today: string = formatDate(new Date(), 'MM/dd/yyyy', 'en');

        let token = await this.authenticationService.encryptString(today).toPromise();
        token = token.replace(/[+&]/g, '');

        let url: string = `${systemInfo.URLClientsOnly}?Mid=${this.midasUser.Code}&Wid=${this.midasUser.NetworkID}&Token=${token}&Site=${systemInfo.SiteCode}&NS=${systemInfo.Namespace}&Machine=browser`;

        if (this.midasUser.Preferences.ClientsOnlyUsername) {
          url = `${url}&COUsername=${this.midasUser.Preferences.ClientsOnlyUsername}`;
        }

        if (this.midasUser.Preferences.ClientsOnlyPassword) {
          url = `${url}&COPassword=${this.midasUser.Preferences.ClientsOnlyPassword}`;
        }

        this.clientOnlyURL = url;
      }
    }
  }
  /** generate RDE URL based on the enviornment config settings.
   If UseAnonymous RDE is true, then navigate
  the user directly to RDE Entry, else RDE login
  */
  private generateRDEURL(): string {
    let baseHref = window.location.href.substring(0, window.location.href.indexOf('#'));
    return !this.authenticationService.Config?.UseAnonymousRDE ? baseHref + '#/rde/login' : baseHref + '#/rde/login/1';
  }
  /**
   * @param nameUser is the full name
   * Function will return initials from name
   */
  public getUserInitials(nameUser: string) {
    const fullName = nameUser?.split(' ');
    const initials = fullName?.shift().charAt(0) + fullName?.pop().charAt(0);
    return initials.toUpperCase();
  }
  /**
   * @returns path for base assets folder
   */
  public getpath() {
    return Utilities.getbasepath() + 'assets/Midas Logo_Care Management White.svg';
  }
}
