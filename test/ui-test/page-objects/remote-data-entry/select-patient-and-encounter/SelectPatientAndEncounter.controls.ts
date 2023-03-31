// Copyright © 2023 COE Team, symplr - All Rights Reserved.
// Unauthorized copying of this file, via any medium is strictly prohibited.
// Author - Prasanth R (COE Team).

import { time } from 'console';
import { BaseControls } from '../../base/Base.controls';

export class SelectPatientAndEncounterControls extends BaseControls {

    constructor() {
        super();
    }

    get lastNameField() {
        return '//*[@formcontrolname="LastName"]//input';
    }

    get firstNameField() {
        return '//*[@formcontrolname="FirstName"]//input';
    }

    get searchByNameRadioButton() {
        return '//input[@id="nameSearchType"]//following-sibling::div';
    }

    get searchByNumberRadioButton() {
        return '//input[@id="numberSearchType"]//following-sibling::div';
    }

    get patientFromEncountersList() {
        return '(//td//span[contains(text(), "_PLACEHOLDER_")])[1]';
    }

    get searchButton() {
        return this.getLocator(this.buttonByText, 'Search');
    }

    get backButton() {
        return this.getLocator(this.buttonByText, 'Back');
    }

    get launchFormButton() {
        return this.getLocator(this.buttonByText, 'Launch Form');
    }

    get patientNameColumn() {
        return '//div[@class="search-result"]//table//tr//td[1]';
    }

    get yesBtnInMutiEncontersPopUp() {
        return this.getLocator(this.buttonByText, 'Yes');
    }

    get noBtnInMutiEncontersPopUp() {
        return this.getLocator(this.buttonByText, 'No');
    }
    
}

export const selectPatientAndEncounterControls = new SelectPatientAndEncounterControls();