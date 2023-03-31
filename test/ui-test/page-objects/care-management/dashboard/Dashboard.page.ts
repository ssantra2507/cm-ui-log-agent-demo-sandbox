// Copyright © 2023 COE Team, symplr - All Rights Reserved.
// Unauthorized copying of this file, via any medium is strictly prohibited.
// Author - Prasanth R (COE Team).

import { BasePage } from '../../base/Base.page';
import { dashboardControls } from './Dashboard.controls';

export enum DashboardMenu {
    Home,
    Worklist,
    Entry,
    Reports,
    Lookup
}

class DashboardPage extends BasePage {

    constructor() {
        super();
    }

    public async selectMenu(menu: DashboardMenu) {
        switch (menu) {
            case DashboardMenu.Home:
                await super.clickElement(dashboardControls.homeMenu);
                break;
            case DashboardMenu.Worklist:
                await super.clickElement(dashboardControls.workListMenu);
                break;
            case DashboardMenu.Entry:
                await super.clickElement(dashboardControls.entryMenu);
                break;
            case DashboardMenu.Reports:
                await super.clickElement(dashboardControls.reportsMenu);
                break;
            default:
                throw new TypeError('Invalid menu passed. Please pass a valid menu');
        }
    }

    public async selectSubMenu(menuItem: string) {
        let menuLocator = dashboardControls.subMenuItem.replace("_PLACEHOLDER_", menuItem);
        await super.clickElement(menuLocator);

    }

    public async selectSubMenuOfSubMenu(menu: string, subMenu: string) {

        const menuAndIndex = {
            "_SUBMENUPLACEHOLDER_": menu,
            "_SUBMENUOFSUBMENUPLACEHOLDER_": subMenu
        }
        let menuLocator = dashboardControls.subMenuItemOfSubMenu.replace(/_SUBMENUPLACEHOLDER_|_SUBMENUOFSUBMENUPLACEHOLDER_/g, matched => menuAndIndex[matched]);
        await super.clickElement(menuLocator);
    }
}

export const dashboardPage = new DashboardPage();