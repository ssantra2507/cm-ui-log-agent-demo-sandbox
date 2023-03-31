// Copyright © 2023 COE Team, symplr - All Rights Reserved.
// Unauthorized copying of this file, via any medium is strictly prohibited.
// Author - Prasanth R (COE Team).

import { BaseControls } from '../../base/Base.controls';

class FormSaveNotificationControls extends BaseControls {

    constructor() {
        super();
    }

    get newEntryButton() {
        return this.getLocator(this.buttonByText, 'New Entry');
    }

    get closeRDEButton() {
        return this.getLocator(this.buttonByText, 'Close RDE');
    }

    get successfulSaveMessage() {
        return this.getLocator(this.textPartialXpath, 'Entry Has Been Saved Successfully');
    }
    
    
}
export const formSaveNotificationControls = new FormSaveNotificationControls();