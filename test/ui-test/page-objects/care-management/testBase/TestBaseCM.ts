// Copyright © 2023 COE Team, symplr - All Rights Reserved.
// Unauthorized copying of this file, via any medium is strictly prohibited.
// Author - Prasanth R (COE Team).

import { BasePage } from "../../base/Base.page";
import { reporter } from "../../../utils/ReportHelper";
import { DashboardMenu, dashboardPage } from "../dashboard/Dashboard.page";
import { randomGenerator } from "../../../utils/RandomGenerator";
import { patientLookupPage } from "../patient-lookup/PatientLookup.page";
class TestBaseCM extends BasePage {

constructor() {
        super();
}

public async selectMenuAndLookUpForPatient(menu: DashboardMenu, subMenu: string, subMenuOfSubMenu: string, patientData: any) {
        reporter.addStep('Go to patient registration from Entry menu in dashboard page');
        await dashboardPage.selectMenu(menu);
        await dashboardPage.selectSubMenu(subMenuOfSubMenu);
        await dashboardPage.selectSubMenuOfSubMenu(subMenu, subMenuOfSubMenu);
        patientData["FirstName"] += randomGenerator.generateRandomNumber();
        patientData["LastName"] += randomGenerator.generateRandomNumber();
        reporter.addStep('Looking up for patient ' + '\"' + patientData["FirstName"] + ', ' + patientData["LastName"] + '\"');
        await patientLookupPage.lookUpForPatient(patientData["LastName"], patientData["FirstName"]);
        return [patientData["FirstName"], patientData["LastName"]];
}
}
export const testBaseCM = new TestBaseCM();