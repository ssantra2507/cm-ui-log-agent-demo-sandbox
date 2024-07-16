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
import { FormDefinitionService } from 'src/app/cm-services/core/form-definition.service';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { TooltipDirective } from 'ngx-bootstrap/tooltip';
import { MegaMenuItem, MenuItem, PrimeIcons } from 'primeng/api';
import { MidasAuthType, SecurityDefn } from 'projects/cm-midas-api';
import { Utilities } from 'src/app/cm-core/classes/utilities';
import { HelpService } from 'src/app/cm-help/service/help.service';
import { DesktopIconService, HostOS } from 'src/app/cm-integration/service/desktop-icon.service';
import { MidasUser } from 'src/app/cm-model/public-api';
import { CommonPropertiesService } from 'src/app/cm-services/core/common-properties.service';
import { LocalStorageService } from 'src/app/cm-services/core/local-storage.service';
import { MenuService } from 'src/app/cm-services/core/menu.service';
import { RdeService } from 'src/app/cm-services/core/rde.service';
import { AuthenticationService, OpenitemsService, HomeService, LogoutReason } from 'src/app/cm-services/public-api';
import { SubSink } from 'subsink';
import { IndexDbService } from 'src/app/cm-form-definition/form-definition/formdefinition/service/index-db.service';
import { ToastrService } from 'ngx-toastr';
import { constantRDE } from 'src/app/cm-core/classes/constant';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/app/cm-core/modal/message/message.component';
import { RemindernoteService } from 'src/app/cm-services/app/remindernote.service';
import { SidebarCommentsService } from 'src/app/cm-services/app/sidebar-comments.service';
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
  messageRef: BsModalRef;

  public subRightAlignCss: string = 'd-flex flex-row-reverse sub-right-align';

  private isWindows: boolean =
    this.desktopIconService.getOS(window.navigator.userAgent, window.navigator.platform) === HostOS.Windows;

  private urlWithToken = '';
  private subSink = new SubSink();

  /** Remaining time to display in header */
  public timeoutDisplay: string;

  private deleteDashboardMenu: MenuItem;
  /** homePageMaintenanceAccess is a boolean to determine whether or not the user should have access to home page maintenance */
  public homePageMaintenanceAccess: boolean = false;

  public sidebarCommentOn: boolean = false;

  /** constructor for the header component
   */
  constructor(
    public authenticationService: AuthenticationService,
    public rdeService: RdeService,
    private homeService: HomeService,
    private modalService: BsModalService,
    private openItemsService: OpenitemsService,
    public toastr: ToastrService,
    private router: Router,
    private menuService: MenuService,
    private commonProperties: CommonPropertiesService,
    private helpService: HelpService,
    private desktopIconService: DesktopIconService,
    private localStorage: LocalStorageService,
    private changeDetector: ChangeDetectorRef,
    public formDefinitionservice: FormDefinitionService,
    private indexDbService: IndexDbService,
    public reminderService: RemindernoteService,
    private sidebarCommentService: SidebarCommentsService
  ) {}

  /** initialization routine for the header
   *  this function gets the user's password information and also starts the menubar functionality
   */
  ngOnInit() {
    this.midasUser = this.authenticationService.getUser();
    this.indexDbService?.deleteAllDataBase();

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

    this.subSink.sink = this.sidebarCommentService.getCommentSidebarStatus().subscribe((state: boolean) => {
      this.sidebarCommentOn = state;
      this.changeDetector.detectChanges();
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
      this.tooltip?.hide();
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
        title: 'Account settings',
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
  public handlePasswordChangeWithUnsavedChanges(response): void {
    const dirtyItemsCount = this.openItemsService?.getDirtyItemsCount();
    if (dirtyItemsCount && dirtyItemsCount >= 1) {
      this.passUnsavedChangesMessage(
        constantRDE?.UnsavedChanges,
        constantRDE?.passwordWarning,
        MessageIcon.error,
        response
      );
    } else {
      this.openChangePassword(response);
    }
  }
  passUnsavedChangesMessage(titleText: string, messageText: string, iconType: MessageIcon, response) {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: titleText,
        message: messageText,
        icon: iconType,
        responseButtons: [
          {
            text: 'Discard Changes',
            value: 'discard',
            buttonType: MessageButtonType.secondary,
            action: MessageAction.save,
          },
          { text: 'Cancel', value: 'Close', buttonType: MessageButtonType.primary, action: MessageAction.close },
        ],
      },
      'message-dialog'
    );
    this.messageRef = this.modalService.show(MessageComponent, modalOptions);
    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      if (this.messageRef?.content?.formclosed) {
        finishedSubscriber.unsubscribe();

        if (this.messageRef?.content?.formclosed) {
          if (this.messageRef?.content?.value === 'discard') {
            /** Save / Discard not yet completed , need to integrate on uocoming sprint */
            //closed all dirty forms
            this.reminderService.isChangePassVar = true;
            this.openItemsService?.closeAllPills(true);
            this.openChangePassword(response);
            this.reminderService.isChangePassVar = false;
          }
        }
      }
    });
  }
  onAccountMenuClick(menuItemKey: string): void {
    switch (menuItemKey) {
      case 'settings':
        this.openSettings();
        return;
      case 'change-password':
        this.authenticationService.getPasswordInfo().subscribe((response) => {
          this.handlePasswordChangeWithUnsavedChanges(response);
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
