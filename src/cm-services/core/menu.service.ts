import { Injectable } from '@angular/core';
import * as JQuery from 'jquery';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { MegaMenuItem, MenuItem } from 'primeng/api';
import { Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { Utilities } from 'src/cm-core/classes/utilities';
import { FocuslookupComponent } from 'src/cm-core/modal/focuslookup/focuslookup.component';
import { RemoteDataentryLookupComponent } from 'src/cm-core/modal/openremotedataentry/openremotedataentry.component';
import { PatientlookupComponent } from 'src/cm-core/modal/patientlookup/patientlookup.component';
import { CareManagementFunctions, CMFunction } from 'src/cm-model/classes/care-management-functions';
import { UserFieldsDefinitionComponent } from 'src/cm-core/modal/user-fields-definition/user-fields-definition.component';
import { AuthService, FunctionListItem, MidasFunctions } from 'projects/cm-midas-api';
import { RdeParameterLookupComponent } from 'src/cm-core/modal/rde-parameter-lookup/rde-parameter-lookup.component';
import { AuthenticationService, OpenitemsService, LockingService, EncounterService } from 'src/cm-services/public-api';
import { Navigation } from 'src/cm-core/classes/navigation';
import { HelpService } from 'src/cm-help/service/help.service';
import { MidasUser } from 'src/cm-model/public-api';

import { SessionStorageService } from './session-storage.service';

type UICMFunction = FunctionListItem & CMFunction;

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

  private bsModalRef: BsModalRef;
  midasUser: MidasUser;
  signonurl: string;
  disableMenu: boolean;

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
    private authService: AuthService,
    private sessionStorage: SessionStorageService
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
      // Loop megaMenuArray groups as set within CMFunctions Navigation Menu
      for (const [index, cmFunction] of this.megaMenuArray.entries()) {
        const columns = new Array<MenuItem>();
        const rows = new Array<MenuItem>();
        const i = { items: [] } as MenuItem;
        // Create Header Row
        i.items.push({ label: cmFunction.DisplayName, icon: cmFunction.icon });
        // Loop cmFunction SubMenus to set remaining row items
        // check if user has both Entry and Inquiry access then add Entry Level Submenu only as Inquiry is not needed Ref:US#627831
        // The below lines of code required for Focus Entry/Inquiry access because for Focus
        // we have the Function Codes ANGFE for all Focus types and ANGFI for inquiry and we need only one Menu Link. Security for the selected focus will be addressed in FocusLookup component
        for (const sub of cmFunction.SubMenus) {
          if (sub?.FunctionCode === MidasFunctions.ANGFE || sub?.FunctionCode === MidasFunctions.ANGFI) {
            const focEntry = mnuArray.find((itm) => itm.DisplayName === sub?.DisplayName);
            if (!focEntry || focEntry === undefined) {
              mnuArray.push(sub);
              i.items.push(this.buildMenuItem(sub, true));
            }
          }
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
        // Push MenuItem[] rows array into MenuItem[] columns array
        columns.push(rows[0]);
        // Push MenuItem[] columns array into MegaMenuItem[] array
        //  Some columns allow for two module sections (e.g. QM and CM)
        //  Use comparisons between coupled modules to determine positioning in column, if applicable
        if (
          cmFunction.DisplayName === 'Case Management' &&
          this.megaMenuArray[index - 1]?.DisplayName === 'Quality Management'
        ) {
          megaMenuItems[0].items[index - 1].push(rows[0]);
        } else if (
          cmFunction.DisplayName === 'Focus Study' &&
          this.megaMenuArray[index - 1]?.DisplayName === 'Data Vision'
        ) {
          megaMenuItems[0].items[index - 1].push(rows[0]);
        } else {
          megaMenuItems[0].items.push(columns);
        }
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
      // If user does not have access to function...
      if (
        !this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
          jsonArray[i].FunctionCode,
          true,
          false,
          false,
          true
        )
      ) {
        // Remove this entry from the array and subtract 1 from i to avoid skipping an entry
        if (!jsonArray[i].SubMenus) {
          jsonArray.splice(i, 1);
          i--;
        }
      }
    }
  }

  /**
   * Fucntion to check teh selected menu was is already added in footer tab or not
   * @param selectedMenuItem
   * @returns Boolean
   */
  public checkFooterTabsItem(selectedMenuItem) {
    let isNewTabItem = true;
    const footerTabItems = this.openitemsService?.getItemList();
    const excludeList = ['RDEDR', 'RDEDRI', 'RDEEHE', 'RDEEHEI', 'RDEDP', 'RDEDPI', 'ESD', 'ESDI', 'FD', 'FDI'];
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
                this.toastr.success(`${item.ClickAction} is not a valid function.`, 'Warning!');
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
      let subMenu$: Element = JQuery(event.originalEvent.currentTarget).closest('li').get(0);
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
    this.midasUser = this.authenticationService.getUser();
    const userID = this.authenticationService.getUser().Code;
    const userType = this.sessionStorage.getItemAsString('userType');
    if (userType === 'ssouser') {
      const signonurl = this.sessionStorage.getItemAsString('signonurl');
      const chrome = localStorage.getItem('chrome');
      this.authService.getIsLoggedInFlag(userID).subscribe((data) => {
        if (!data && chrome === 'y') {
          window.location.href = signonurl;
        } else {
          this.openLookUp(modalOptions, cmFunction);
        }
      });
    } else {
      this.openLookUp(modalOptions, cmFunction);
    }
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

  /** opens the patient lookup modal
   * @param cmFunction is the Care Management Functions object to use.
   * @param event is the handler to the lookup event.
   */
  public openFocusLookup(cmFunction: CMFunction, event): void {
    if (event) {
      if (event.originalEvent) {
        event.originalEvent.preventDefault();
      } else {
        event.preventDefault();
      }
    }
    const modalOptions = Utilities.getModalOptions<FocuslookupComponent>(
      {
        uiFunctionCode: cmFunction.FunctionCode,
        cmFunction,
      },
      'focus-lookup-modal'
    );
    this.midasUser = this.authenticationService.getUser();
    const userID = this.authenticationService.getUser().Code;
    const userType = this.sessionStorage.getItemAsString('userType');
    if (userType === 'ssouser') {
      const signonurl = this.sessionStorage.getItemAsString('signonurl');
      const chrome = localStorage.getItem('chrome');
      this.authService.getIsLoggedInFlag(userID).subscribe((data) => {
        if (!data && chrome === 'y') {
          window.location.href = signonurl;
        } else {
          this.modalService.show(FocuslookupComponent, modalOptions);
        }
      });
    } else {
      this.modalService.show(FocuslookupComponent, modalOptions);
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
    this.midasUser = this.authenticationService.getUser();
    const userID = this.authenticationService.getUser().Code;
    const userType = this.sessionStorage.getItemAsString('userType');
    if (userType === 'ssouser') {
      const signonurl = this.sessionStorage.getItemAsString('signonurl');
      const chrome = localStorage.getItem('chrome');

      this.authService.getIsLoggedInFlag(userID).subscribe((data) => {
        if (!data && chrome === 'y') {
          window.location.href = signonurl;
        } else {
          this.modalService.show(RemoteDataentryLookupComponent, modalOptions);
        }
      });
    } else {
      this.modalService.show(RemoteDataentryLookupComponent, modalOptions);
    }  
  }

  /** opens the RDE Parameters (settings) modal
   * @param cmFunction is the Care Management Functions object to use.
   * @param event is the handler to the lookup event.
   */
  public openRemoteDataEntryParameterLookup(cmFunction: CMFunction, event): void {
    if (event?.originalEvent) {
      event.originalEvent.preventDefault();
    } else {
      event.preventDefault();
    }
    const modalOptions = Utilities.getModalOptions<RdeParameterLookupComponent>(
      {
        cmFunction,
      },
      'rde-parameter-lookup-modal'
    );
    this.midasUser = this.authenticationService.getUser();
    const userID = this.authenticationService.getUser().Code;
    const userType = this.sessionStorage.getItemAsString('userType');
    if (userType === 'ssouser') {
      const signonurl = this.sessionStorage.getItemAsString('signonurl');
      const chrome = localStorage.getItem('chrome');

      this.authService.getIsLoggedInFlag(userID).subscribe((data) => {
        if (!data && chrome === 'y') {
          window.location.href = signonurl;
        } else {
          this.modalService.show(RdeParameterLookupComponent, modalOptions);
        }
      });
    } else {
      this.modalService.show(RdeParameterLookupComponent, modalOptions);
    }  
  }

  /** opens the process User Field Definition lookup modal
   * @param args - An array of any arguments to pass to the method to execute
   */
  public openUserFieldDefinitionLookup(args: UICMFunction) {
    const modalOptions = Utilities.getModalOptions<UserFieldsDefinitionComponent>(
      { functioncode: args.FunctionCode },
      'userFieldDefinition-lookup-modal'
    );
    this.midasUser = this.authenticationService.getUser();
    const userID = this.authenticationService.getUser().Code;
    const userType = this.sessionStorage.getItemAsString('userType');
    if (userType === 'ssouser') {
      const signonurl = this.sessionStorage.getItemAsString('signonurl');
      const chrome = localStorage.getItem('chrome');

      this.authService.getIsLoggedInFlag(userID).subscribe((data) => {
        if (!data && chrome === 'y') {
          window.location.href = signonurl;
        } else {
          this.bsModalRef = this.modalService.show(UserFieldsDefinitionComponent, modalOptions);
          return false
        }
      });
    } else {
      this.bsModalRef = this.modalService.show(UserFieldsDefinitionComponent, modalOptions);
      return false
    }  
  }

  /** opens System Management modules directly (no modal lookup)
   * @param cmFunction is the Care Management Functions object to use.
   */
  public openSysMgmtFunction(cmFunction: CMFunction): void {
    const nv = new Navigation(
      this.toastr,
      this.router,
      this.authenticationService,
      this.modalService,
      this.openitemsService,
      this.lockingService,
      this.encounterService
    );
    nv.navigate(cmFunction?.FunctionCode, 0, 0, 0, '', null, null, null, 0);
  }
}
