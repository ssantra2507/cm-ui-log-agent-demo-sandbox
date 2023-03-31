// Copyright © 2023 COE Team, symplr - All Rights Reserved.
// Unauthorized copying of this file, via any medium is strictly prohibited.
// Author - Prasanth R (COE Team).

import { BasePage } from '../../base/Base.page';
import { formSaveNotificationControls } from './FormSaveNotification.controls';

class FormSaveNotificationPage extends BasePage {

    constructor() {
        super();
    }

    public async openNewFallEventForm() {
        await super.clickElement(formSaveNotificationControls.newEntryButton);
    }

    public async getFormSaveNotificationMessage() {
        await super.waitTillElementDisplayed(formSaveNotificationControls.successfulSaveMessage);
        return await super.getElementText(formSaveNotificationControls.successfulSaveMessage);
    }
}

export const formSaveNotificationPage = new FormSaveNotificationPage();