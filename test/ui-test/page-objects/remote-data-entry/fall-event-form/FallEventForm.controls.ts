// Copyright © 2023 COE Team, symplr - All Rights Reserved.
// Unauthorized copying of this file, via any medium is strictly prohibited.
// Author - Prasanth R (COE Team).

import { BaseControls } from '../../base/Base.controls';

class FallEventFormControls extends BaseControls {

    constructor() {
        super();
    }

    get requiredInfoTab() {
        return '//*[@id="cm-formly-tabs"]//ul//li//span[contains(text(), "Required Information")]';
    }
    
    get fallInfoTab() {
        return '//*[@id="cm-formly-tabs"]//ul//li//span[contains(text(), "Fall Information")]';
    }
    
    get notificationsTab() {
        return '//*[@id="cm-formly-tabs"]//ul//li//span[contains(text(), "Notification & Submission")]';
    }

    get fallLocationField() {
        return '//*[@dictionary="Locations"]//input';
    }

    get fallLocationFromList() {
        return '(//typeahead-container//div[contains(@class, "item-name-dict")])[1]';
    }

    get fallTypeField() {
        return '//*[@dictionary="EventTypes"]//input';
    }

    get eventWitnessedYesRadioBtn() {
        return '(//div[contains(text(), "Was this event witnessed")]//parent::label)//following-sibling::div//input[@value="Y"]';
    }

    get eventWitnessedNoRadioBtn() {
        return '(//div[contains(text(), "Was this event witnessed")]//parent::label)//following-sibling::div//input[@value="N"]';
    }

    get dateReceivedField() {
        return '(//cm-date)[1]//input';
    }

    get enteredByField() {
        return '//*[@dictionary="Employees"]//input';
    }

    get physicianNotifiedYesRadioBtn() {
        return '(//div[contains(text(), "Was the treating physician notified of this event")]//parent::label)//following-sibling::div//input[@value="Y"]';
    }

    get physicianNotifiedNoRadioBtn() {
        return '(//div[contains(text(), "Was the treating physician notified of this event")]//parent::label)//following-sibling::div//input[@value="N"]';
    }

    get familyNotifiedYesRadioBtn() {
        return '(//div[contains(text(), "Was the family notified of this event")]//parent::label)//following-sibling::div//input[@value="Y"]';
    }

    get familyNotifiedNoRadioBtn() {
        return '(//div[contains(text(), "Was the family notified of this event")]//parent::label)//following-sibling::div//input[@value="N"]';
    }

    get okBtnInEventReportingGreetingPopUp() {
        return this.getLocator(this.buttonByText, 'OK');
    }

    get submitButton() {
        return this.getLocator(this.buttonByText, 'Submit');
    }

    get cancelButton() {
        return this.getLocator(this.buttonByText, 'Cancel');
    }

    get saveButton() {
        return this.getLocator(this.buttonByText, 'Save');
    }

    get nonPatientIdField() {
        return '//*[@dictionary="NonPatientIds"]//input';
    }

    get nonPatientIdFromList() {
        return '//button//span[contains(text(), "_PLACEHOLDER_")]';
    }

    get nonPatientNameField() {
        return '(//*[contains(text(), "Non-Patient Name")]/parent::label)//following-sibling::div//input';
    }

    get nonPatientPhoneNumberField() {
        return '(//*[contains(text(), "Non-Patient Phone Number")]/parent::label)//following-sibling::div//input';
    }
    
}
export const fallEventFormControls = new FallEventFormControls();