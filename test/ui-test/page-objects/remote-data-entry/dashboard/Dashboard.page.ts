// Copyright © 2023 COE Team, symplr - All Rights Reserved.
// Unauthorized copying of this file, via any medium is strictly prohibited.
// Author - Prasanth R (COE Team).

import { BasePage } from '../../base/Base.page';
import { dashboardControls } from './Dashboard.controls';
import { SelectPatientAndEncounterControls } from '../select-patient-and-encounter/SelectPatientAndEncounter.controls';

export enum FormType {

    Risk,
    PatientRelations
}

class DashboardPage extends BasePage { 
    
    private patientAndEncounterControls: SelectPatientAndEncounterControls;

    constructor() {
        super();
        this.patientAndEncounterControls = new SelectPatientAndEncounterControls();
    }

    public async selectFormType(formType: FormType) {
        switch(formType) {
            case FormType.Risk:
                await super.clickElement(dashboardControls.riskFormRadioButton);
                break;
            case FormType.PatientRelations:
                await super.clickElement(dashboardControls.patientRelationsFormRadioButton);
                break;
            default:
                throw new TypeError('Invalid menu passed. Please pass a valid menu');
        }
      }

      public async openFallEventForPatient(eventData) {
        await super.pause();

        // Search and select form.
        await this.selectFormType(FormType.Risk);
        await this.searchAndSelectForm(eventData['RiskFormName']);
        
        // Search and select facility.
        await this.selectFacility(eventData['Facility']);

        await super.enterText(dashboardControls.eventDateField, eventData['EventDate']);
        await super.clickElement(dashboardControls.individualTypeOptionPatient);
        await super.clickElement(dashboardControls.nextButton);

        // Select patient and encounter.
        await super.clickElement(this.patientAndEncounterControls.searchByNameRadioButton);
        await super.enterText(this.patientAndEncounterControls.lastNameField, eventData['LastName']);
        await super.clickElement(this.patientAndEncounterControls.searchButton);

        // Select patient from enounters list and open form.
        await super.clickElement(this.patientAndEncounterControls.patientFromEncountersList.replace('_PLACEHOLDER_', eventData['LastName'] + ', ' + eventData['FirstName']));
        await super.clickElement(this.patientAndEncounterControls.launchFormButton);
        // To be checked.
        // await super.clickElement(this.patientAndEncounterControls.yesBtnInMutiEncontersPopUp);
      }

      async searchAndSelectForm(formName: string) {
        await super.enterText(dashboardControls.searchFormField, formName);
        await super.clickElement(dashboardControls.formsListItem.replace('_PLACEHOLDER_', formName));
      }

      async selectFacility(facility: string) {
        

        // let isFacilitySearchBoxPresent = await super.isElementExisting(dashboardControls.facilitySearchBox)
        // console.log('\n\n\n Is Facility field a SEARCH BOX \n\n', isFacilitySearchBoxPresent);
        try {
            // Try block works if facility field is a searchbox.
            await super.enterText(dashboardControls.facilitySearchBox, facility);
            let facilityFromList = await super.getElementText(dashboardControls.facilityFromList);
            if(facilityFromList.includes(facility)) {
                await super.clickElement(dashboardControls.facilityFromList);
            }
        }

        catch(ex) {
            // Catch block handles if facility field is a dropdown.
            await super.clickElement(dashboardControls.facilityListDropdownField);
            let facilityList = await super.findElements(dashboardControls.facilityDropdownListItems);
            for(let i = 0; i < facilityList.length; i++) {
                if(facility == await facilityList[i].getText()) {
                    await facilityList[i].click();
                    break;
                }
            }
        }
      }

      
      async openFallEventFormForNonPatient(eventData: any) {
        await super.pause();
        // Search and select form.
        await this.selectFormType(FormType.Risk);
        await this.searchAndSelectForm(eventData['RiskFormName']);

        // Search and select facility.
        await this.selectFacility(eventData['Facility']);

        await super.enterText(dashboardControls.eventDateField, eventData['EventDate']);
        await browser.keys('\ue00c');
        await super.clickElement(dashboardControls.individualTypeOptionNonPatient);
        await super.clickElement(dashboardControls.launchFormButton);
      }
      
}

export const dashboardPage = new DashboardPage();