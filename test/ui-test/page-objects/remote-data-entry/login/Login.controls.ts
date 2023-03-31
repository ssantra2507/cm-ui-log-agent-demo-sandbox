// Copyright © 2023 COE Team, symplr - All Rights Reserved.
// Unauthorized copying of this file, via any medium is strictly prohibited.
// Author - Prasanth R (COE Team).

import { BaseControls } from '../../base/Base.controls';

class LoginControls extends BaseControls {

    constructor() {
        super();
    }

    get usernameField() {
        return '//input[@placeholder="Username"]';
    }

    get passwordField() {
        return '//input[@placeholder="Password"]';
    }

    get logInButton() {
        return '//button[contains(text(), "Log Into RDE")]';
    }

    get continueToSiteButton() {
        return '//button[contains(text(), "Continue to Site")]';
    }

}

export const loginControls = new LoginControls();