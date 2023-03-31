// Copyright © 2023 COE Team, symplr - All Rights Reserved.
// Unauthorized copying of this file, via any medium is strictly prohibited.
// Author - Prasanth R (COE Team).

import { masterconfig as sharedConfig } from './wdio.master.conf';

export const config: WebdriverIO.Config = {

    ...sharedConfig,
    
    services: [ 'chromedriver' ],

    maxInstances: 1,
        
            capabilities:
            [{
                browserName: 'chrome',
                acceptInsecureCerts: true,
                'goog:chromeOptions': {
                    'excludeSwitches': [ 'enable-automation' ],
                    'args': ['--password-store=basic' ],
                    'useAutomationExtension': false,
                    'prefs' : {
                        'credentials_enable_service': false,
                        'profile.password_manager_enabled': false
                    }
                 }
            }]
};
