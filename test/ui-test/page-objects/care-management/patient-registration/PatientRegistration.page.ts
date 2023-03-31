// Copyright © 2023 COE Team, symplr - All Rights Reserved.
// Unauthorized copying of this file, via any medium is strictly prohibited.
// Author - Prasanth R (COE Team).

import { BasePage } from '../../base/Base.page';
import { TIME_OUT } from '../../base/Timeout.enum';
import { patientRegistrationControls } from './PatientRegistration.controls';
import { randomGenerator } from '../../../utils/RandomGenerator';

class PatientRegistrationPage extends BasePage {

    constructor() {
        super();
    }

    public async registerPatient(patientData: any) {
        await super.waitTillElementClickable(patientRegistrationControls.nameField, TIME_OUT.xxxl);
        let uId = randomGenerator.generateRandomAlphaNumericString();
        await super.enterText(patientRegistrationControls.universalIdField, uId);
        await super.enterText(patientRegistrationControls.DOBField, patientData['DOB']);
        let selectElement = await super.findElement(patientRegistrationControls.genderDropdown);
        await selectElement.selectByVisibleText(patientData['Gender']);
        await super.clickElement(patientRegistrationControls.saveButton);
    }
}

export const patientRegistrationPage = new PatientRegistrationPage();