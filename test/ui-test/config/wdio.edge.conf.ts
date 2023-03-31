// Copyright © 2023 COE Team, symplr - All Rights Reserved.
// Unauthorized copying of this file, via any medium is strictly prohibited.
// Author - Prasanth R (COE Team).

import { masterconfig as sharedConfig } from './wdio.master.conf';

export const config: WebdriverIO.Config = {

    ...sharedConfig,
    
    services: [ 'edgedriver' ],

    maxInstances: 1,
        
            capabilities:
            [{
                browserName: 'MicrosoftEdge',
                // browserVersion: '108.0.1462.54',
                // path: '/'
                'goog:chromeOptions': {
                    'excludeSwitches': [ 'enable-automation' ],
                    'args': ['--password-store=basic', 'start-maximized' ],
                    'useAutomationExtension': false,
                    'prefs' : {
                        'credentials_enable_service': false,
                        'profile.password_manager_enabled': false
                    }
                 }
            }]
};
