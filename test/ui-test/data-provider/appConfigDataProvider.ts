// Copyright © 2023 COE Team, symplr - All Rights Reserved.
// Unauthorized copying of this file, via any medium is strictly prohibited.
// Author - Prasanth R (COE Team).

import { appEnvironment } from '../config/wdio.master.conf';

const appConfig = require(`../config/appConfig.${appEnvironment}.json`);

export class AppConfigDataProvider {
    private AdminWebPortalUrl: string;
    private Login: string;
    private Password: string;

    constructor(user: string, appUnderTest: string) {
        this.AdminWebPortalUrl = appConfig[appUnderTest]['appUrl'];
        this.Login =  appConfig[appUnderTest]['users'][user].login;
        this.Password = appConfig[appUnderTest]['users'][user].password;
    }

    get adminWebPortalUrl() {
       return this.AdminWebPortalUrl;
    }

    get userLogin() {
        return this.Login;
    }

    get userPassword() {
        return this.Password;
    }

}