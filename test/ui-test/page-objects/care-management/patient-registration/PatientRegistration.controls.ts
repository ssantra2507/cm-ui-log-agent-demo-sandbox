// Copyright © 2023 COE Team, symplr - All Rights Reserved.
// Unauthorized copying of this file, via any medium is strictly prohibited.
// Author - Prasanth R (COE Team).

import { BaseControls } from '../../base/Base.controls';

class PatientRegistrationControls extends BaseControls {

    constructor() {
        super();
    }

    get nameField() {
        return '//*[@formcontrolname="Name"]//input';
    }

    get universalIdField() {
        return '//*[@formcontrolname="UNVID"]//input';
    }

    get DOBField() {
        return '//*[@formcontrolname="DOB"]//input';
    }

    get genderDropdown() {
        return '//*[@formcontrolname="Sex"]';
    }

    get saveButton() {
        return '//button[contains(text(), "Save")]';
    }

    get cancelButton() {
        return '//button[contains(text(), "Cancel")]';
    }

}

export const patientRegistrationControls = new PatientRegistrationControls();