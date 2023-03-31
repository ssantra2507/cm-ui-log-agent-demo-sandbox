// Copyright © 2023 COE Team, symplr - All Rights Reserved.
// Unauthorized copying of this file, via any medium is strictly prohibited.
// Author - Prasanth R (COE Team).

import { BasePage } from '../../base/Base.page';
import { fallEventFormControls } from './FallEventForm.controls';
import { AppConfigDataProvider } from '../../../data-provider/appConfigDataProvider';

export enum IndividualType {
    Patient,
    NonPatient
}

class FallEventForm extends BasePage {
    private appConfig: AppConfigDataProvider;

    constructor() {
        super();
    }

    public async fillInRequiredInfo(fallEventData: any, individualType: IndividualType = IndividualType.Patient) {

        if(individualType == IndividualType.NonPatient) {
            await super.enterText(fallEventFormControls.nonPatientIdField, fallEventData['NonPatientID']);
            await super.waitTillElementDisplayed(fallEventFormControls.nonPatientIdFromList.replace('_PLACEHOLDER_', fallEventData['NonPatientID']));
            await browser.keys("\uE007");
            // await super.clickElement(fallEventFormControls.nonPatientIdFromList.replace('_PLACEHOLDER_', fallEventData['NonPatientID']));
            await super.enterText(fallEventFormControls.nonPatientNameField, fallEventData['NonPatientName']);
            await super.enterText(fallEventFormControls.nonPatientPhoneNumberField, fallEventData['NonPatientPhone']);
        }

        // Search and select fall location.
        await $(fallEventFormControls.fallLocationField).scrollIntoView();
        await super.enterText(fallEventFormControls.fallLocationField, fallEventData['Location']);
        let locationFromList = await super.getElementText(fallEventFormControls.fallLocationFromList);
        await super.clickElement(fallEventFormControls.fallLocationFromList);
        await $(fallEventFormControls.enteredByField).scrollIntoView();
        await super.clickElement(fallEventFormControls.enteredByField);
        await super.enterText(fallEventFormControls.enteredByField, fallEventData['EnteredByLastName'] + ', ' + fallEventData['EnteredByFirstName']);
        await super.clickElement(fallEventFormControls.submitButton);
        
        if(individualType == IndividualType.Patient) {
            await super.clickElement(fallEventFormControls.saveButton);
        }
    }
}

export const fallEventPage = new FallEventForm();