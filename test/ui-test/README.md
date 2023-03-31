# Midas Web UI Automation

## Pre-requisites

1. Install the latest stable version of node js from https://nodejs.org/en/
2. With recommended settings, the installer takes care of installing npm and setting required system variables and paths.

## Project structure explained

### "config" folder
1. This folder keeps all the config files such as WebdriverIO config files and other application config files.
2. "wdio.master.conf.ts" config file keeps all the WebdriverIO, Jasmine and other reporting framework (like allure) related configurations. It also holds hooks for scenarios.
3. Files like "appConfig.qa.json" hold application data specific to a particular environment. App URL and credentials to be used in tests can be stored here.

### "data-provider" folder
1. This has data provider classes to read raw data from .csv files and .json files and provide them to tests in required object formats.

### "page-objects" folder
1. This holds all the page classes and page controls classes. The folder can be used for all three pplication ("Care Management", "Remote Data Entry" and "Focus").

### "test" folder
1. This folder holds the Jasmine specs. Specs for all three applications "Care Management", "Remote Data Entry" and "Focus" can be placed under this.

### "test-data" folder
1. This holds test data in the form of .csv files.

## Writing tests

### Page objects and page methods
1. To begin with a scenario, identify page elements and define them in control classes (with extension ".controls.ts"). UI elements are defined in controls classes in the form of string properties.

    An example page control class for login page. All the control classes should inherit base control class.
```
import { BaseControls } from '../../base/Base.controls';

export class LoginControls extends BaseControls {

    constructor() {
        super();
    }

    get usernameField() {
        return '//input[@placeholder="Username"]';
    }
}
```

2. Page methods are written in page classes (with extension ".page.ts"). Each page in the application can have it own page class. All the page classes should inherit base page class.
    An example page class
    
```
import { BasePage } from '../../base/Base.page';
import { LoginControls } from './Login.controls';

export class LoginPage extends BasePage {

    private loginControls: LoginControls;

    constructor() {
        super();
        this.loginControls = new LoginControls();
    }

    public async login(user: string) {        
        await super.enterText(this.loginControls.usernameField, this.appConfig.userLogin);
        await super.enterText(this.loginControls.passwordField, this.appConfig.userPassword);
        await super.clickElement(this.loginControls.logInButton);
        await super.clickElement(this.loginControls.continueToSiteButton);
      }
}
```

### Jasmine tests

An example scenario written using Jasmine
```
// Import required page and other classes here
import { LoginPage } from '../../../../page-objects/care-management/login/Login.page';
import { CSVDataProvider } from '../../../../data-provider/csvDataProvider';
import { ReportHelper } from '../../../../utils/ReportHelper';

// Define the objects here

let loginPage: LoginPage; // Defining an object for LoginPage
let csvDataProvider: CSVDataProvider;
let reporter: ReportHelper;

var suite = describe('Care Management - Patient Creation', async() => {
    
    // Define the test case id and test data file name.
    
    var testCaseId = 'TCID310587'; // Define test case id.
    var testDataFileName = 'PatientData.csv'; // Define test data file name
    loginPage = new LoginPage(); // Instantiate page class objects before using.
    dashboardPage = new DashboardPage();
    csvDataProvider = new CSVDataProvider();
    patientRegistrationPage = new PatientRegistrationPage();
    reporter = new ReportHelper();
    it('should create a patient successfully',async() => {

        reporter.addStep('Logging into the application'); // Log your steps using reporter utility. The description given here can be see in allure report as a step.
        await loginPage.login('admin');
        reporter.addStep('Go to patient registration from Entry menu in dashboard page');
        await dashboardPage.selectMenu(DashboardMenu.Entry);
        // Add steps further as required
    });
  });
```

## Running tests
1. Use Visual Studio code to write and run tests. From terminal, using environmental variable, set the Midas app environment to be tested.

Examples:

2. If tests have to run against QA environment.
  $env:ENV = "qa"
  
3. If tests have to run against prod environment.
  $env:ENV = "prod"
  
4. After setting the environment, run tests using npm command defined in the scripts section of "package.json" file.
  
  Examples of defining wdio commands in package.json
  ```
    "scripts": {
    "allTestsCM": "wdio ./config/wdio.chrome.conf.ts --suite allTestsCM",
    "allTestsRDE": "wdio ./config/wdio.chrome.conf.ts --suite allTestsRDE",
    "allure": "allure generate ./reports/allure-results -c -o ./reports/allure-report && allure open ./reports/allure-report"
  }
  ```
5. To run tests of particular configuration.
    "npm run allTestsCM" -> This will run tests based on the config defined.
    
Please refer the link https://webdriver.io/docs/testrunner/ for more details on WDIO's test runner configuration and options.
