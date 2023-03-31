// Copyright © 2023 COE Team, symplr - All Rights Reserved.
// Unauthorized copying of this file, via any medium is strictly prohibited.
// Author - Prasanth R (COE Team).

import { BaseControls } from '../../base/Base.controls';

class DashboardControls extends BaseControls {
    constructor() {
        super();
    }
    get homeMenu() {
        return '(//span[contains(text(), "Home")])[1]';
    }
    get workListMenu() {
        return '(//span[contains(text(), "Worklist")])[1]';
    }

    get entryMenu() {
        return '(//span[contains(text(), "Entry")])[1]';
    }
    get reportsMenu() {
        return '(//span[contains(text(), "Reports")])[1]';
    }
    get lookUpMenu() {
        return '(//span[contains(text(), "Lookup")])[1]';
    }
    get subMenuItem() {
        return '(//li[contains(@class, "p-menuitem-active")]//span[contains(text(),"_PLACEHOLDER_")])[1]';
    }
    get subMenuItemOfSubMenu() {
        // return '(//span[contains(text(), "_SUBMENUPLACEHOLDER_")])[_INDEX_]/ancestor::li[1]//p-menubarsub//span[contains(text(), "_SUBMENUOFSUBMENUPLACEHOLDER_")]';
        return '(//li[contains(@class, "p-menuitem-active")]//span[contains(text(),"_SUBMENUPLACEHOLDER_")])[1]//ancestor::li[1]//ul//span[contains(text(), "_SUBMENUOFSUBMENUPLACEHOLDER_")]'
    }
}

export const dashboardControls = new DashboardControls();