import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  OnDestroy,
  OnInit,
  Output,
  ViewChild,
  ChangeDetectionStrategy
} from '@angular/core';
import { Router } from '@angular/router';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { TooltipDirective } from 'ngx-bootstrap/tooltip';
import { MegaMenuItem, MenuItem, PrimeIcons } from 'primeng/api';
import { MegaMenu } from 'primeng/megamenu';
import { MidasAuthType, SecurityDefn } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { HelpService } from 'src/cm-help/service/help.service';
import { DesktopIconService, HostOS } from 'src/cm-integration/service/desktop-icon.service';
import { MidasUser } from 'src/cm-model/public-api';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { LocalStorageService } from 'src/cm-services/core/local-storage.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { MenuService } from 'src/cm-services/core/menu.service';
import { RdeService } from 'src/cm-services/core/rde.service';
import { AuthenticationService, OpenitemsService, HomeService, LogoutReason } from 'src/cm-services/public-api';
import { SubSink } from 'subsink';
import { IndexDbService } from 'src/cm-form-definition/form-definition/formdefinition/service/index-db.service';
import { ToastrService } from 'ngx-toastr';
import { constantRDE } from 'src/cm-core/classes/constant';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { RemindernoteService } from 'src/cm-services/app/remindernote.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { AboutComponent } from '../../about/about.component';
import { ChangepasswordComponent } from '../../changepassword/changepassword.component';
import { SettingsComponent } from '../../settings/settings.component';

/** component declaration for the header component */
@Component({
  standalone: false,
  selector: 'app-header',
  templateUrl: './header.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./header.component.scss'],
})

/** header component class.  This component manages the top toolbar for the application */
export class HeaderComponent implements OnInit, AfterViewInit, OnDestroy {
  /** sidebarTogglerClicked is an output method which is emitted so that the application can handle updated sidebar expanded behavior. */
  @Output() sidebarTogglerClicked = new EventEmitter<boolean>();
  /** viewChild for hiding tooltip for ipad at resolution below 800px */
  @ViewChild('ipadToolTip', { static: false }) public tooltip: TooltipDirective;
  /** viewChild references for MegaMenu to override hover behavior */
  @ViewChild('functionMegaMenu') functionMegaMenu: MegaMenu;
  @ViewChild('smMegaMenu') smMegaMenu: MegaMenu;
  /** bsModalRef is the reference to the Bootstrap Modal used for things like messages, change password, patient lookup */
  private bsModalRef: BsModalRef;
  /** midasUser is the currently logged in user */
  private midasUser: MidasUser;
  /** array of menuitemsRight for the menubar  */
  public menuItemsRight: MenuItem[];
  /** array of menuitemsCenter for the menubar  */
  private menuItemsCenter: MenuItem[];
  /** array of items for the megaMenu */
  megaMenuItems: MegaMenuItem[];
  /** array of items for the megaMenu - System Management */
  megaMenuSMItems: MegaMenuItem[];
  /** show Change Password in Account Menu */
  private showChangePassword: boolean;
  messageRef: BsModalRef;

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
  sidebarDocument: boolean = false;

  public sidebarDashboardsOn: boolean = false;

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
    private toastService: ToastNotificationService,
    private sidebarCommentService: SidebarCommentsService,
    public dashboardService: DashboardService,
    private sessionStorage: SessionStorageService
  ) {}

  /** initialization routine for the header
   *  this function gets the user's password information and also starts the menubar functionality
   */
  ngOnInit() {
    this.midasUser = this.authenticationService.getUser();
    this.indexDbService?.deleteAllDataBase();

    // Get Menu Structure
    this.setMenuItems();

    // Check if Account Menu (if applicable) should grant access to Change Password modal
    this.authenticationService.getAuthType().subscribe((authType) => {
      // AllowPasswordChange mirrors legacy's per-user "User Can Change Password" admin flag
      // (UserDefn.AllowUserToChangePassword). Only an explicit false hides it, so a session
      // missing the field doesn't regress against the documented new-user default of true.
      // On EUM sites, non-EUM users sign in with a CM password (login marks them 'cmuser'), so they still need Change Password.
      const isPasswordUser =
        authType === MidasAuthType.CMU ||
        (authType === MidasAuthType.EUM && this.sessionStorage.getItemAsString('userType') === 'cmuser');
      this.showChangePassword = isPasswordUser && this.midasUser?.AllowPasswordChange !== false;
      this.changeDetector.detectChanges();
    });

    this.subSink.sink = this.sidebarCommentService.getCommentSidebarStatus().subscribe((state: boolean) => {
      this.sidebarCommentOn = state;
      this.sidebarDocument = this.sidebarCommentOn ? this.sidebarCommentOn : this.sidebarDocument;
      this.changeDetector.detectChanges();
    });

    this.subSink.sink = this.sidebarCommentService.getDocumentSidebarStatus().subscribe((state: boolean) => {
      this.sidebarDocument = state;
      this.sidebarCommentOn = this.sidebarDocument ? this.sidebarDocument : this.sidebarCommentOn;
      this.changeDetector.detectChanges();
    });

    this.subSink.sink = this.dashboardService.getDashboardSidebarStatus().subscribe((state: boolean) => {
      this.sidebarDashboardsOn = state;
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
        this.toastService.genericToast(
          'Opening CM desktop',
          'The Care Management desktop application is being opened',
          'success'
        );
        //// To fix the Custom Protocol issue with latest Browser versions of Edge and chrome Version 130 #Bug:1087213
        const urlTokenFixed = this.urlWithToken.replace('//', '');
        window.location.assign(urlTokenFixed);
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

  /** ngAfterViewInit - to perform action after view init */
  public ngAfterViewInit(): void {
    this.disableMegaMenuHover();
  }

  /** Disable hover-to-open behavior on MegaMenu dropdowns (Function, System Management).
   * PrimeNG opens MegaMenu on hover by default; override to make it click-only.
   *
   * Must be re-applied whenever a MegaMenu's `@if` re-renders it (e.g. Function appearing once
   * Emergency Access grants module access mid-session, AB#1778217) — a ViewChild created after
   * ngAfterViewInit is a fresh PrimeNG instance with the original hover-open method, so it never got
   * patched and stays hover-sensitive until a full page refresh reconstructs it from scratch. */
  private disableMegaMenuHover(): void {
    if (this.functionMegaMenu) {
      this.functionMegaMenu.onItemMouseEnter = () => {};
    }
    if (this.smMegaMenu) {
      this.smMegaMenu.onItemMouseEnter = () => {};
    }
  }

  /** Destroy method clears anything that needs to go away when the page closes */
  ngOnDestroy() {
    if (this.bsModalRef) {
      this.bsModalRef.hide();
    }
    this.subSink.unsubscribe();
  }

  /** sidebar toggler change event, fires when the sidebar is expanded or collapsed
   * @param clickedIcon is the name of the icon clicked in header
   */
  public sidebarTogglerChange(clickedIcon: string): void {
    // An invalid InterQual comment must not be hideable by switching to Favorites/Notifications
    // either - this bypassed layout.component.ts's own interQualEnabled guard on
    // onSidebarTogglerClicked() entirely, since it force-closes Comments/Document/Dashboards
    // itself rather than going through that method's per-section checks.
    if (this.sidebarCommentService.isInterQualCommentInvalid()) {
      return;
    }
    // Same for Indicator Definition's Settings panel while it has an error showing.
    if (this.sidebarCommentService.isSmarTrackDefinitionSettingsBlocked()) {
      this.sidebarCommentService.requestSmarTrackDefinitionAction({ type: 'close' });
      return;
    }
    // Set Other Sidebar Status to false
    this.sidebarCommentService.setCommentSidebarStatus(false);
    this.sidebarCommentService.setDocumentSidebarStatus(false);
    // this.sidebarCommentService.setReassignedReviewsSidebarStatus(false);
    this.sidebarCommentService.setAssignmentRulesSidebarStatus(false);
    this.sidebarCommentService.setWorkAssignmentSidebarStatus(false);
    this.sidebarCommentService.setSysRuleFunctionsSidebarStatus(false);
    this.dashboardService.setDashboardSidebarStatus(false);
    this.homeService.sidebarRSSFeedOn = false;
    // Do not toggle sidebar if user clicks between Favorites and Notifications display
    if (this.homeService.activeIcon === '' || this.homeService.activeIcon === clickedIcon) {
      this.sidebarTogglerClicked.emit(true);
      this.formDefinitionservice.triggerClassToggleFav();
      if (Utilities.isIPadScreen()) {
        this.tooltip?.hide();
      }
    }
    // Update active icon
    this.homeService.activeIcon = this.homeService.activeIcon === clickedIcon ? '' : clickedIcon;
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

    // Mega Menus (standard)
    //  Get Menu Structure and Filter based on permissions
    this.menuService.securityFilterMenus();
    this.megaMenuItems = this.menuService.getMegaMenuItems();
    this.megaMenuSMItems = this.menuService.getMegaMenuSMItems();

    // Some menu items (e.g. Review Criteria Assignment) are filtered by site parameters that are
    // fetched asynchronously, so the mega menus are rebuilt once that filtering finishes.
    this.subSink.sink = this.menuService.menuUpdated$.subscribe(() => {
      this.megaMenuItems = this.menuService.getMegaMenuItems();
      this.megaMenuSMItems = this.menuService.getMegaMenuSMItems();
      this.changeDetector.detectChanges();
      this.disableMegaMenuHover();
    });

    // Right HEADER Menu - Care Management
    this.menuItemsRight = [
      {
        visible: this.sideBarEnabled(),
        label: '',
        icon: PrimeIcons.STAR,
        tooltip: 'Favorites',
        command: () => {
          this.sidebarTogglerChange('Favorites');
        },
      },
      {
        icon: PrimeIcons.DESKTOP,
        styleClass: 'no-content',
        visible:
          this.isWindows && !Utilities.isIPadScreen() && !this.authenticationService.Config.DisableDesktopIntegration,
        command: () => {
          this.openDesktopCM();
        },
      },
      {
        visible: this.sideBarEnabled(),
        label: '',
        icon: PrimeIcons.BELL,
        tooltip: 'Notifications',
        command: () => {
          this.sidebarTogglerChange('Notifications');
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
   * Open the Legacy desktop CM application
   */
  private openDesktopCM(): void {
    this.urlWithToken = '';
    this.authenticationService.generateToken();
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
        if (this.authenticationService.loggingOut === false) {
          // dirty items count === 1 condition is handled in authentication service
        if (this.openItemsService.getDirtyItemsCount() > 1) {
            this.toastService.genericToast('Unsaved Changes', 'Multiple pages have unsaved changes.', 'warning');
          }
        }
        return;
    }
  }
}
