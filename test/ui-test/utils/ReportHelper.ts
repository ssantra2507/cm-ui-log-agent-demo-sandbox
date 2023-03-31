// Copyright © 2023 COE Team, symplr - All Rights Reserved.
// Unauthorized copying of this file, via any medium is strictly prohibited.
// Author - Prasanth R (COE Team).

import allureReporter from '@wdio/allure-reporter'

class ReportHelper {

    constructor() {
        
      }

      addStep(step: string) {
        allureReporter.addStep(step);
      }

}

export const reporter = new ReportHelper();