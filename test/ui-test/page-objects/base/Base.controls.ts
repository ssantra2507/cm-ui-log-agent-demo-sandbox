// Copyright © 2023 COE Team, symplr - All Rights Reserved.
// Unauthorized copying of this file, via any medium is strictly prohibited.
// Author - Prasanth R (COE Team).

export const locatorsPlaceHolder = '_PLACEHOLDER_';
export class BaseControls {
    constructor() {

    }

    getLocator(locator: string, value: string) {
        locator = locator.replace(locatorsPlaceHolder, value);
        return locator;
    }

    get textPartialXpath() {
        return '//*[contains(text(),' + '\"' + locatorsPlaceHolder + '\")]';
    }

    get buttonByText() {
        return '//button[contains(text(),' + '\"' + locatorsPlaceHolder + '\")]';
    }
}