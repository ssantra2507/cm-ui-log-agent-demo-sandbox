import { Injectable } from '@angular/core';
import $ from 'jquery';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MegaMenuItem, MenuItem } from 'primeng/api';
import { Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { forkJoin, Subject } from 'rxjs';
import { Utilities } from 'src/cm-core/classes/utilities';
import { RemoteDataentryLookupComponent } from 'src/cm-core/modal/openremotedataentry/openremotedataentry.component';
import { PatientlookupComponent } from 'src/cm-core/modal/patientlookup/patientlookup.component';
import { EmployeeLookupComponent } from 'src/cm-core/modal/employeelookup/employeelookup.component';
import { CareManagementFunctions, CMFunction } from 'src/cm-model/classes/care-management-functions';
import { AuthService, MidasFunctions } from 'projects/cm-midas-api';
import { AuthenticationService, OpenitemsService, LockingService, EncounterService } from 'src/cm-services/public-api';
import { Navigation } from 'src/cm-core/classes/navigation';
import { HelpService } from 'src/cm-help/service/help.service';
import { MidasUser } from 'src/cm-model/public-api';
import { SmartReportService } from 'src/cm-services/reporting/smart-report.service';
import { ModuleConflictService } from 'src/cm-services/app/module-conflict.service';
import { MessageComponent, MessageIcon, MessageButtonType, MessageAction } from 'src/cm-core/modal/message/message.component';
import { CoreService } from './core.service';
import { SessionStorageService } from './session-storage.service';
import { ToastNotificationService } from './toast-notification.service';

/** MenuService provides the menuitems for the menus */
@Injectable({
  providedIn: 'root',
})

/** Export Class for MenuService */
export class MenuService {
  /** Care Management Functions class */
  private cmFunctions: CareManagementFunctions;
  /** Stored Header Menu Bar Items List */
  private storedHeaderMenuItems: MenuItem[];
  /** JSON Array for loading the Mega Menu and rendering through user security */
  private megaMenuArray: CMFunction[] = [];
  /** JSON Array for loading the Mega Menu (System Management) and rendering through user security */
  private megaMenuSMArray: CMFunction[] = [];

  midasUser: MidasUser;
  signonurl: string;
  disableMenu: boolean;

  /** Emits whenever the mega menu arrays change after they were first built (e.g. once the
   * InterQual/MCG site parameters come back), so the header can rebuild its rendered menu items. */
  public readonly menuUpdated$ = new Subject<void>();

  /** Constructor for MenuService Class
   * @param authenticationService AuthenticationService
   * @param modalService Modal Service for the Patient Lookup
   */
  constructor(
    protected router: Router,
    private authenticationService: AuthenticationService,
    public modalService: BsModalService,
    protected toastr: ToastrService,
    private openitemsService: OpenitemsService,
    private lockingService: LockingService,
    private encounterService: EncounterService,
    private helpservice: HelpService,
    protected toastService: ToastNotificationService,
    private authService: AuthService,
    private sessionStorage: SessionStorageService,
    private smartReportService: SmartReportService,
    private moduleConflictService: ModuleConflictService,
    private coreService: CoreService
  ) {
    this.cmFunctions = new CareManagementFunctions();
    this.authenticationService.logoutEvent.subscribe(() => {
      this.clearMenuItems();
    });
  }

  /** getMegaMenuItems is the main point of entry for Mega Menu Module
   * @returns MegaMenuItem[] - An array of menu items within MegaMenuItem wrapper
   */
  public getMegaMenuItems(): MegaMenuItem[] {
    // Initialize MegaMenu Header
    let megaMenuItems = [] as MegaMenuItem[];
    megaMenuItems = [
      {
        label: 'Function',
        styleClass: 'p-menuitem-showdrop text-center',
        items: [],
      },
    ];

    // Add MenuItems as needed for MegaMenu structure
    if (this.megaMenuArray.length === 0) {
      megaMenuItems = [];
    }
    if (this.megaMenuArray.length > 0) {
      let mnuArray = new Array<CMFunction>();
      const sectionMap = new Map<number, CMFunction[]>();

      for (const fn of this.megaMenuArray) {
        const section = fn.columnSection;

        let functions = sectionMap.get(section);
        if (!functions) {
          functions = [];
          sectionMap.set(section, functions);
        }

        functions.push(fn);
      }
      // Loop megaMenuArray groups as set within CMFunctions Navigation Menu
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      for (const [columnSection, functions] of sectionMap) {
        const columns = new Array<MenuItem>();
        const rows = new Array<MenuItem>();

        for (const cmFunction of functions) {
          const i: MenuItem = { items: [] };
          // Create Header Row
          i.items.push({
            label: cmFunction.DisplayName,
            icon: cmFunction.icon,
          });
          // Loop cmFunction SubMenus to set remaining row items
          // check if user has both Entry and Inquiry access then add Entry Level Submenu only as Inquiry is not needed Ref:US#627831
          // The below lines of code required for Focus Entry/Inquiry access because for Focus
          // we have the Function Codes ANGFE for all Focus types and ANGFI for inquiry and we need only one Menu Link. Security for the selected focus will be addressed in FocusLookup component
          for (const sub of cmFunction.SubMenus) {
            // check if user has both Entry and Inquiry access then add Entry Level Submenu only as Inquiry is not needed Ref:US#627831
            const editItem = this.cmFunctions?.editFunctions.find((func) => func === sub?.FunctionCode);
            if (editItem) {
              mnuArray.push(sub);
              i.items.push(this.buildMenuItem(sub, true));
            } else {
              // If not Entry/Edit function, then check if Inquiry function
              const viewItem = this.cmFunctions?.viewFunctions.find((viewFunc) => viewFunc === sub?.FunctionCode);
              if (viewItem) {
                // check if the Display Names match for both the Entries.
                const viewEntry = mnuArray.find((itm) => itm.DisplayName === sub.DisplayName);
                if (!viewEntry || viewEntry === undefined) {
                  // entry item/menu  do not exist meaning User has only Inquiry access
                  i.items.push(this.buildMenuItem(sub, true));
                }
              }
            }
          }
          // Push Items into MenuItem[] rows array
          rows.push(i);
        }
        // Push MenuItem[] rows array into MenuItem[] columns array
        columns.push(...rows);
        // Push MenuItem[] columns array into MegaMenuItem[] array
        megaMenuItems[0].items.push(columns);
      }
    }
    return megaMenuItems;
  }

  /** getMegaMenuSMItems is the main point of entry for Mega Menu (System Management) Module
   * @returns MegaMenuItem[] - An array of menu items within MegaMenuItem wrapper
   */
  public getMegaMenuSMItems(): MegaMenuItem[] {
    // Initialize MegaMenu Header
    let megaMenuItems = [] as MegaMenuItem[];
    megaMenuItems = [
      {
        label: Utilities.isIPadScreen() ? 'Sys Mgmt' : 'System Management',
        styleClass: 'p-menuitem-showdrop text-center',
        items: [],
      },
    ];
    if (this.megaMenuSMArray.length === 0) {
      megaMenuItems = [];
    }

    // Add MenuItems as needed for MegaMenu structure
    if (this.megaMenuSMArray.length > 0) {
      // Loop megaMenuArray groups as set within CMFunctions Navigation Menu
      for (const cmFunction of this.megaMenuSMArray) {
        if (cmFunction?.SubMenus) {
          const columns = new Array<MenuItem>();
          const rows = new Array<MenuItem>();
          const i = { items: [] } as MenuItem;
          // Create Header Row
          i.items.push({ label: cmFunction.DisplayName, icon: cmFunction.icon });
          // Loop cmFunction SubMenus to set remaining row items
          for (const sub of cmFunction.SubMenus) {
            i.items.push(this.buildMenuItem(sub, false));
          }
          // Push Items into MenuItem[] rows array
          rows.push(i);
          // Push MenuItem[] rows array into MenuItem[] columns array
          columns.push(rows[0]);
          // Push MenuItem[] columns array into MegaMenuItem[] array
          megaMenuItems[0].items.push(columns);
        }
      }
    }
    return megaMenuItems;
  }

  /** securityFilterMenus - Filters full access menus based on user security to determine which functions should appear. */
  public securityFilterMenus(): void {
    // MegaMenu Array - Functions
    this.megaMenuArray = this.cmFunctions.getMegaMenuNavigationMenu();
    // MegaMenu Array - System Management
    this.megaMenuSMArray = this.cmFunctions.getMegaMenuSMNavigationMenu();
    // Once they're loaded, apply user specific security
    this.traverseCMFunctionForAccess(this.megaMenuArray);
    this.traverseCMFunctionForAccess(this.megaMenuSMArray);
    // Review Criteria Assignment only makes sense when at least one review criteria source
    // (InterQual or MCG) is enabled at the site level - hide it from System Management otherwise.
    this.filterReviewCriteriaAssignmentByReviewCriteriaParams();
    for (const menu of this.megaMenuArray) {
      if (menu.FunctionCode === 'QAE') {
        for (const subMenu of menu.SubMenus) {
          if (subMenu.FunctionCode === 'QAR') {
            this.helpservice.getQualityMngtEntry(true);
            break;
          } else {
            this.helpservice.getQualityMngtEntry(false);
          }
        }
      }
    }
  }

  /** traverseCMFunctionForAccess goes through the CMFunction array and checks the user account for access and removes menu items that are not allowed
   * @param jsonArray - CMFunction[] - Array of function codes to traverse
   */
  private traverseCMFunctionForAccess(jsonArray: CMFunction[]): void {
    for (let i = 0; i < jsonArray.length; i++) {
      // If sub-menu exists, first traverse/filter sub-menu
      //  Note: As of mega menu adoption, all functions will launch from sub-menus
      if (jsonArray[i].SubMenus) {
        this.traverseCMFunctionForAccess(jsonArray[i].SubMenus);
        // If after traversing sub-menu the sub-menu is empty, remove parent
        if (jsonArray[i].SubMenus.length === 0) {
          delete jsonArray[i].SubMenus;
        }
      }
      if (
        !this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
          jsonArray[i].FunctionCode,
          true,
          false,
          false,
          true
        )
      ) {
        // If no primary access, check AlternateFunctionCodes and accessFunctionCodes (if defined).
        // This allows a menu item to remain visible when the user has access
        // to any one of those codes, even without access to the primary FunctionCode.
        // AlternateFunctionCodes also swaps the navigation target (openDefaultRouteFunction),
        // and is treated as a module-level function (dev/environment support is checked).
        const hasAlternateFunctionAccess = jsonArray[i].AlternateFunctionCodes?.some((altCode) =>
          this.authenticationService.hasFunctionOrWorklistFunctionSecurity(altCode, true, false, false, true)
        );

        // accessFunctionCodes is visibility-only (navigation stays on the primary FunctionCode).
        // Do NOT apply the module-level support check (moduleFunction = false) so visibility
        // matches how the target page gates each sub-module/tab internally. Otherwise a
        // dev-gated sub-module code (e.g. URP) would hide the menu even when its tab is usable.
        const hasAccessCodeAccess = jsonArray[i].accessFunctionCodes?.some((accessCode) =>
          this.authenticationService.hasFunctionOrWorklistFunctionSecurity(accessCode, true, false, false, false)
        );

        const hasAlternateAccess = hasAlternateFunctionAccess || hasAccessCodeAccess;

        // And sub-menu is empty altogether...
        if (!hasAlternateAccess && !jsonArray[i].SubMenus) {
          // Remove primary menu entry from the array and subtract 1 from i to avoid skipping an entry
          jsonArray.splice(i, 1);
          i--;
        }
      }
  }
  }

  /**
   * Hides "Review Criteria Assignment" from the Case Management Settings mega menu group when both
   * the InterQual and MCG review criteria site parameters are turned off ('N') - there is nothing to
   * assign either way, so the menu item would just open a screen with no usable criteria columns.
   * For web applications: uses InterqualMRS and ignores INTERQUAL? site parameter
   * Runs after security filtering, since the site parameters are unrelated to function security and
   * are fetched (and cached) asynchronously via CoreService rather than being present on the user.
   */
  private filterReviewCriteriaAssignmentByReviewCriteriaParams(): void {
    forkJoin([
      this.coreService.getSiteParameter('INTERQUALMRS?'),
      this.coreService.getSiteParameter('MCG GUIDELINES?'),
    ]).subscribe(([interQualMrsParam, mcgParam]) => {
      if (interQualMrsParam === 'N' && mcgParam === 'N') {
        for (const menu of this.megaMenuSMArray ?? []) {
          if (menu.FunctionCode === MidasFunctions.CSA && menu.SubMenus) {
            menu.SubMenus = menu.SubMenus.filter(
              (sub) => !(sub.FunctionCode === MidasFunctions.CSA && sub.DisplayName === 'Review Criteria Assignment')
            );
          }
        }
        this.menuUpdated$.next();
      }
    });
  }

  /**
   * Fucntion to check teh selected menu was is already added in footer tab or not
   * @param selectedMenuItem
   * @returns Boolean
   */
  public checkFooterTabsItem(selectedMenuItem: CMFunction): boolean {
    let isNewTabItem = true;
    const footerTabItems = this.openitemsService?.getItemList();
    const excludeList = ['RDEDR', 'RDEDRI', 'RDEEHE', 'RDEEHEI', 'RDEDP', 'RDEDPI', 'ESD', 'ESDI', 'FD', 'FDI'];
    // `FD` and `ESD`: the menu entry must never be a no-op. The exclude list matches on the function
    // code alone, so any open definition pill — listing OR editor — used to deaden the entry for both
    // dispatchers (this service and the Favorites rail). When the *listing* pill is open we switch to
    // it; when only editor pills are open we let the ClickAction open the listing fresh.
    // Deliberately not extended to RDE*: those still open modals and are out of scope.
    // `MRS` (Medical Records Definition, engg-task 11.12) shares the FD listing-pill shape (`MRS|`).
    if (
      selectedMenuItem?.FunctionCode === MidasFunctions.FD ||
      selectedMenuItem?.FunctionCode === MidasFunctions.ESD ||
      selectedMenuItem?.FunctionCode === MidasFunctions.MRS
    ) {
      // false = "handled here, don't run the ClickAction"; true = "open the listing".
      return !this.activateDefinitionListingPill(selectedMenuItem.FunctionCode);
    }
    if (footerTabItems && footerTabItems.length > 0) {
      const isTabItemAdded = footerTabItems?.filter((tabItem) => {
        return (
          tabItem?.componentKey?.split('|')[0] === selectedMenuItem?.FunctionCode &&
          excludeList?.includes(selectedMenuItem?.FunctionCode) &&
          !tabItem.isHidden
        );
      });
      isNewTabItem = isTabItemAdded?.length === 0;
    }
    return isNewTabItem;
  }

  /**
   * Switches to the already-open definition **listing** pill (Focus Study or User Fields), if there
   * is one.
   *
   * The listing pill's key is the bare function code (`'FD|'` / `'ESD|'`) — see
   * `CMFunctionsTree.FocusDefinitionDef.GetPillKey` / `UserFieldDef.GetPillKey` — which is what
   * distinguishes it from the editor pills (`FD|0|0|<formOID>|0`).
   *
   * @param functionCode the listing's function code (`FD` or `ESD`)
   * @returns true when a listing pill was found and activated
   */
  private activateDefinitionListingPill(functionCode: MidasFunctions): boolean {
    const listingKey = functionCode + '|';
    const listingPill = this.openitemsService
      ?.getItemList()
      ?.find((tabItem) => tabItem?.componentKey === listingKey && !tabItem.isHidden);
    if (!listingPill) {
      return false;
    }
    // Same shape as a pill-strip click (footer.component.ts).
    this.openitemsService.selectItem(listingPill.id);
    this.router.navigate([listingPill.route]);
    return true;
  }

  /** buildMenuItem builds a PrimeNG MenuItem from a Care Management Functions entry or lookup navigation menu
   * @param item object with {DisplayName: string,  routerLink: string, ClickAction: string, ActionArgs: [string]}
   * @param submenu - boolean - True if the menu item is a submenu
   * @returns MenuItem
   */
  private buildMenuItem(item: CMFunction, submenu?: boolean, isIPadScreen: boolean = false): MenuItem {
    return {
      label: item.DisplayName,
      styleClass: 'p-submenu-dropdown-item',
      items: item.SubMenus
        ? item.SubMenus.map((subItem) => {
            return this.buildMenuItem(subItem, true, isIPadScreen);
          })
        : undefined,
      command: item.ClickAction
        ? (event) => {
            if (this.checkFooterTabsItem(item)) {
              if (this[item.ClickAction]) {
                this[item.ClickAction](item, event);
              } else {
                this.toastService.genericToast(`${item.ClickAction} is not a valid function.`, '', 'warning');
              }
            }
          }
        : isIPadScreen
        ? undefined
        : (event) => {
            this.defaultSubMenuAction(event);
          },
      badge: item.ClickAction,
      //routerLink: item.routerLink, Not exists in our CM functions. Is n use?
      title: null,
    };
  }

  /**
   * defaultSubMenuAction - Set the default event - for submenu
   * @param event - PrimeNg MenuItem event
   */
  private defaultSubMenuAction(event): void {
    if (event) {
      if (event.originalEvent) {
        event.originalEvent.preventDefault();
        event.originalEvent.stopPropagation();
      } else {
        event.preventDefault();
        event.stopPropagation();
      }
      //adding active class to the submenu to prevent hide of sub-subMenu
      let subMenu$: Element = $(event.originalEvent.currentTarget).closest('li').get(0);
      setTimeout(() => {
        if (!subMenu$.classList.contains('p-menuitem-active')) {
          subMenu$.classList.add('p-menuitem-active');
        }
      }, 1);
    }
  }

  /** clearMenuItems is called during application logout to reset all menus for access reasons. */
  private clearMenuItems(): void {
    this.megaMenuArray = null;
    this.megaMenuSMArray = null;
    this.storedHeaderMenuItems = null;
  }

  /** opens the patient lookup modal
   * @param pModel is the model or function code for the lookup to use.  eq. REG = Risk Event.  These are from the existing application.
   * @param event is the handler to the lookup event.
   */
  public openPatientLookup(cmFunction: CMFunction, event): void {
    if (event)
      if (event.originalEvent) {
        event.originalEvent.preventDefault();
      } else {
        event.preventDefault();
      }

    const modalOptions = Utilities.getModalOptions<PatientlookupComponent>(
      {
        cmFunction,
      },
      'patient-lookup-modal'
    );
    this.openLookUp(modalOptions, cmFunction);
  }

  /** opens the employee lookup modal for the employee-keyed Risk forms (Workers Comp, Employee
   *  Health). Mirrors openPatientLookup, but launches the dedicated EmployeeLookupComponent, which
   *  resolves an employee (and, for Workers Comp, a case) then navigates to the target form.
   * @param cmFunction is the Care Management Functions object to use (drives title/route/case-step).
   * @param event is the handler to the lookup event.
   */
  public openEmployeeLookup(cmFunction: CMFunction, event): void {
    if (event) {
      if (event.originalEvent) {
        event.originalEvent.preventDefault();
      } else {
        event.preventDefault();
      }
    }

    const modalOptions = Utilities.getModalOptions<EmployeeLookupComponent>(
      {
        cmFunction,
      },
      'employee-lookup-modal'
    );
    this.modalService.show(EmployeeLookupComponent, modalOptions);
  }

  openLookUp(modalOptions, cmFunction) {
    this.modalService.show(PatientlookupComponent, modalOptions);
    let functionCode;
    this.helpservice.routeNo?.subscribe((res) => {
      functionCode = res;
    });
    // eslint-disable-next-line @typescript-eslint/dot-notation
    if (cmFunction.FunctionCode === 'EE' && window['shouldRunSpellcheck'] === true && functionCode === 'FEE') {
      // eslint-disable-next-line @typescript-eslint/dot-notation
      window['shouldRunSpellcheck'] = false;
    }
  }

  /** opens the form definition lookup modal
   * @param cmFunction is the Care Management Functions object to use.
   */
  public openFormDefinitionLookup(cmFunction: CMFunction): void {
    const modalOptions = Utilities.getModalOptions<RemoteDataentryLookupComponent>(
      {
        cmFunction,
      },
      'patient-lookup-modal'
    );
    this.modalService.show(RemoteDataentryLookupComponent, modalOptions);
  }

  /** opens the DataVision SmartReport URL in a new browser tab */
  public openSmartReport(): void {
    this.smartReportService.launchSmartReport();
  }

  /** opens modules directly using Default Route of module and Function Code only (no modal lookup)
   * @param cmFunction is the Care Management Functions object to use.
   */
  public openDefaultRouteFunction(cmFunction: CMFunction): void {
    let functionCode = cmFunction?.FunctionCode;

    // Block Role Maintenance if User/Role Definition is currently open
    if (functionCode === MidasFunctions.ROLEMT && this.moduleConflictService.isRoleMaintenanceBlocked()) {
      const blocker = this.moduleConflictService.getBlockingModuleName();
      const modalOptions = Utilities.getModalOptions<MessageComponent>(
        {
          title: 'Role Maintenance blocked',
          message: `${blocker} is currently open.`,
          icon: MessageIcon.lock,
          responseButtons: [
            { text: 'Close', value: 'close', buttonType: MessageButtonType.primary, action: MessageAction.close },
          ],
        },
        'message-dialog'
      );
      this.modalService.show(MessageComponent, modalOptions);
      return;
    }

    if (functionCode && cmFunction.AlternateFunctionCodes?.length > 0) {
      if (!this.authenticationService.hasFunctionOrWorklistFunctionSecurity(functionCode, true, false, false, false)) {
        const altCode = cmFunction.AlternateFunctionCodes.find((code) =>
          this.authenticationService.hasFunctionOrWorklistFunctionSecurity(code, true, false, false, false)
        );
        if (altCode) {
          functionCode = altCode;
        }
      }
    }
    const nv = new Navigation(
      this.toastr,
      this.toastService,
      this.router,
      this.authenticationService,
      this.modalService,
      this.openitemsService,
      this.lockingService,
      this.encounterService
    );
    nv.navigate(functionCode, 0, 0, 0, '', null, null, null, 0);
  }

  /** Navigate to a route specified in ActionArgs
   * @param cmFunction is the Care Management Functions object containing the route in ActionArgs[0]
   * @param event is the click event (optional)
   */
  public routerLink(cmFunction: CMFunction, event?): void {
    if (event) {
      if (event.originalEvent) {
        event.originalEvent.preventDefault();
      } else {
        event.preventDefault();
      }
    }

    if (cmFunction?.ActionArgs && cmFunction.ActionArgs.length > 0) {
      this.router.navigateByUrl(cmFunction.ActionArgs[0]);
    }
  }
}
