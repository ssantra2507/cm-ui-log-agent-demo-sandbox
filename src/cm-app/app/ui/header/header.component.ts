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
import { Utilities } from 'src/cm-core/classes/utilities';
import { HelpService } from 'src/cm-help/service/help.service';
import { DesktopIconService, HostOS } from 'src/cm-integration/service/desktop-icon.service';
import { MidasUser } from 'src/cm-model/public-api';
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
  /** array of menuitemsCenter for the menubar  */
  private menuItemsCenter: MenuItem[];
  /** array of items for the megaMenu */
  private megaMenuItems: MegaMenuItem[];
  /** array of items for the megaMenu - System Management */
  private megaMenuSMItems: MegaMenuItem[];
  /** show Change Password in Account Menu */
  private showChangePassword: boolean;

  public subRightAlignCss: string = 'd-flex flex-row-reverse sub-right-align';

  private isWindows: boolean =
    this.desktopIconService.getOS(window.navigator.userAgent, window.navigator.platform) === HostOS.Windows;

  private urlWithToken = '';
  private subSink = new SubSink();

  /** Variable for Clients Only URL */
  private clientOnlyURL: string;
  /** Remaining time to display in header */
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
    private changeDetector: ChangeDetectorRef,
    public formDefinitionservice: FormDefinitionService,
    private indexDbService: IndexDbService
  ) {}

  /** initialization routine for the header
   *  this function gets the user's password information and also starts the menubar functionality
   */
  async ngOnInit() {
    this.midasUser = this.authenticationService.getUser();
    this.indexDbService?.deleteAllDataBase();

    await this.loadClientOnlyURL();

    // Get Menu Structure and Filter based on permissions
    this.menuService.securityFilterMenus();
    // Set Menus (standard)
    this.setMenuItems();
    // Set Mega Menus
    this.megaMenuItems = this.menuService.getMegaMenuItems();
    this.megaMenuSMItems = this.menuService.getMegaMenuSMItems();

    // Check if Account Menu (if applicable) should grant access to Change Password modal
    this.authenticationService.getAuthType().subscribe((authType) => {
      this.showChangePassword = authType === MidasAuthType.CMU;
    });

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

    this.subSink.sink = this.authenticationService.sideBarVisibilityChanged.subscribe(() => {
      this.changeDetector.detectChanges();
    });

    this.changeDetector.detectChanges();
  }

  /** ngAfterViewInit - to perform actionafter view init */
  public ngAfterViewInit(): void {
    //adding eventlistiner on mouse leave to remove active class from submenu added through defaultSubMenuAction
    if (!Utilities.isIPadScreen())
      document.querySelectorAll('li.p-menuitem.p-menu-parent').forEach((submenu) => {
        submenu.addEventListener('mouseleave', () => {
          submenu.classList.remove('p-menuitem-active');
        });
      });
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
    if (Utilities.isIPadScreen()) {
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
    this.menuItemsCenter = [
      {
        label: 'Home',
        styleClass: 'text-center no-drop-down',
        routerLink: '/home',
        items: [],
      },
    ];

    if (this.authenticationService.hasFunctionOrWorklistFunctionSecurity('STW', true)) {
      this.menuItemsCenter = this.menuItemsCenter.concat({
        label: 'Worklist',
        styleClass: 'text-center no-drop-down',
        routerLink: ['/worklist'],
        items: [],
      });
    }

    // Right HEADER Menu - Care Management
    this.menuItemsRight = [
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
        icon: PrimeIcons.DESKTOP,
        styleClass: 'no-content',
        visible:
          this.isWindows && !Utilities.isIPadScreen() && !this.authenticationService.Config.DisableDesktopIntegration,
        command: () => {
          if (this.enableDownloadPlugin()) {
            this.openDesktopCM();
          } else {
            this.downloadRegFile();
          }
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
    ];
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
    if (Utilities.isIPadScreen() && this.authenticationService.getSideBarState()) {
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

  /** symplr Account Menu Selection
   * @param menuItemKey is the 'key' property value being passed from event details
   */
  onAccountMenuClick(menuItemKey: string): void {
    switch (menuItemKey) {
      case 'settings':
        this.openSettings();
        return;
      case 'change-password':
        this.authenticationService.getPasswordInfo().subscribe((response) => {
          this.openChangePassword(response);
        });
        return;
      case 'about':
        this.openAbout();
        return;
      case 'sign-out':
        this.authenticationService.logoutCheck();
        return;
    }
  }
}
