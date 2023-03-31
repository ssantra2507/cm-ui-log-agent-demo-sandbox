// Copyright © 2023 COE Team, symplr - All Rights Reserved.
// Unauthorized copying of this file, via any medium is strictly prohibited.
// Author - Prasanth R (COE Team).

import { BaseControls } from '../../base/Base.controls';

class DashboardControls extends BaseControls {

    constructor() {
        super();
    }

    get riskFormRadioButton() {
        return '//input[@id="typeRisk"]//following-sibling::div';
    }

    get patientRelationsFormRadioButton() {
        return '//input[@id="typePatRel"]';
    }

    get searchFormField() {
        return '//*[@name="selectedForm"]//input[contains(@class, "p-listbox-filter")]';
    }

    get formsListItem() {
        return '//li[contains(@class, "p-listbox-item")]//div[contains(text(), "_PLACEHOLDER_")]';
    }

    get facilitySearchBox() {
        return '//*[@formcontrolname="Facility"]//input';
    }    

    get facilityFromList() {
        return '//typeahead-container//div[contains(@class, "item-name-dict")]';
    }

    get facilityListDropdownField() {
        return '//*[@formcontrolname="Facility"]'
    }

    get facilityDropdownListItems() {
        return '//*[@formcontrolname="Facility"]//ul//li';
    }

    get eventDateField() {
        return '//*[@formcontrolname="eventDate"]//input';
    }

    get individualTypeOptionPatient() {
        return '//input[@id="patientType"]//following-sibling::div';
    }

    get individualTypeOptionNonPatient() {
        return '//input[@id="nonpatientType"]//following-sibling::div';
    }

    get nextButton() {
        return super.getLocator(this.buttonByText, 'Next');
    }

    get cancelButton() {
        return super.getLocator(this.buttonByText, 'Cancel');
    }

    get launchFormButton() {
        return super.getLocator(this.buttonByText, 'Launch Form');
    }
    
}
export const dashboardControls = new DashboardControls();