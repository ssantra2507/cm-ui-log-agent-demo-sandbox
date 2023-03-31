// Copyright © 2023 COE Team, symplr - All Rights Reserved.
// Unauthorized copying of this file, via any medium is strictly prohibited.
// Author - Prasanth R (COE Team).

import { BasePage } from '../../base/Base.page';
import { patientLookupControls } from './PatientLookup.controls';

class PatientLookupPage extends BasePage {

    constructor() {
        super();
    }

    public async lookUpForPatient(lastName: string, firstName: string) {
        await super.waitTillElementDisplayed(patientLookupControls.lastNameField);
        await super.enterText(patientLookupControls.lastNameField, lastName.replace(/\s/g, ""));
        await super.enterText(patientLookupControls.firstNameField, firstName.replace(/\s/g, ""));
        await super.clickElement(patientLookupControls.searchButton);
        try {
            await super.clickElement(patientLookupControls.addPatientButton);
        }
        catch(ex) {
            await super.clickElement(patientLookupControls.addPatientButtonOverride);
        }
      }
}

export const patientLookupPage = new PatientLookupPage();