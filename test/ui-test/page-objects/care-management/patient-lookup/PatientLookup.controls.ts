// Copyright © 2023 COE Team, symplr - All Rights Reserved.
// Unauthorized copying of this file, via any medium is strictly prohibited.
// Author - Prasanth R (COE Team).

import { BaseControls } from '../../base/Base.controls';

class PatientLookupControls extends BaseControls {

    constructor() {
        super();
    }

    get lastNameField() {
        return '//*[@name="lastname"]//input';
    }

    get firstNameField() {
        return '//*[@name="firstname"]//input';
    }

    get searchButton() {
        return '//button[contains(text(), "Search")]';
    }

    get addPatientButton() {
        return '//button[contains(text(), "Add Patient")]';
    }

    get addPatientButtonOverride() {
        return '//button[@tooltip="Add Patient"]';
    }

}
export const patientLookupControls = new PatientLookupControls();