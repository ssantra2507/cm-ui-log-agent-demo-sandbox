// Copyright © 2023 COE Team, symplr - All Rights Reserved.
// Unauthorized copying of this file, via any medium is strictly prohibited.
// Author - Prasanth R (COE Team).

import { BasePage } from '../../base/Base.page';
import { loginControls } from './Login.controls';
import { AppConfigDataProvider } from '../../../data-provider/appConfigDataProvider';

const AppUnderTest = 'careManagement';
class LoginPage extends BasePage {
    private appConfig: AppConfigDataProvider;
    
    constructor() {
        super();
    }

    public async login(user: string) {
        await super.maximizeWindow();
        this.appConfig = new AppConfigDataProvider(user, AppUnderTest);
        await super.navigateTo(this.appConfig.adminWebPortalUrl);
        await super.waitTillElementDisplayed(loginControls.usernameField);
        await super.enterText(loginControls.usernameField, this.appConfig.userLogin);
        await super.enterText(loginControls.passwordField, this.appConfig.userPassword);
        await super.clickElement(loginControls.logInButton);
        await super.clickElement(loginControls.continueToSiteButton);
      }
}

export const loginPage = new LoginPage();