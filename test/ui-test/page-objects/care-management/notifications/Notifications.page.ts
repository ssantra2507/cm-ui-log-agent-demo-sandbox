// Copyright © 2023 COE Team, symplr - All Rights Reserved.
// Unauthorized copying of this file, via any medium is strictly prohibited.
// Author - Prasanth R (COE Team).

import { BasePage } from "../../base/Base.page";
import { notificationControls } from "./Notifications.controls";
class NotificationPage extends BasePage {

    constructor() {

        super();
    }
    public async getNotificationMessage() {
        return await super.getElementText(notificationControls.formSaveNotification);
    }

    public async dismissToastNotification() {
        await super.clickElement(notificationControls.toastCloseButton);
    }
}
export const notificationPage = new NotificationPage();