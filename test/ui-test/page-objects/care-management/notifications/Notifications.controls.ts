// Copyright © 2023 COE Team, symplr - All Rights Reserved.
// Unauthorized copying of this file, via any medium is strictly prohibited.
// Author - Prasanth R (COE Team).

import { BaseControls } from "../../base/Base.controls";

class NotificationControls extends BaseControls {

    constructor() {
        super();
    }
    get formSaveNotification() {
        return '//*[@id="toast-container"]//*[contains(@class, "toast-title")]';
    }

    get toastCloseButton() {
        return '//button[contains(@class, "toast-close-button")]';
    }

}
export const notificationControls = new NotificationControls();