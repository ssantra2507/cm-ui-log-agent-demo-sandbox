# Midas Care Management

## Initial setup

This project was generated with Angular version 13 and requires Node 16 or higher.

Install Node.js Version Manager, or 'nvm' (https://github.com/coreybutler/nvm-windows#installation--upgrades)

1. Run it in console with admin priviledges
2. At command prompt, change directory to locally mapped install directory (e.g. cd c:\TFS\Angular\11.0\CMAngular)
3. Next, run `nvm install 20.10.0` and `nvm use 20.10.0`

Alternatively, if you do not need to work with CM 11.0 you can download (https://nodejs.org/en/download/) and install Node 16 directly.

In Angular Terminal, run `npm install` to get referenced packages.

Note: If developing in 11.0 and 11.1 versions, you will need to switch between appropriate version of Node.js using nvm at command prompt:

1. Change directory to locally mapped install directory

- For 11.0 - (example: cd c:\TFS\Angular\11.0\CMAngular)
- For 11.1 - (example: cd c:\TFS\Angular\11.1\CM_Alpha-11.0-2.0\CMAngular)

2. Run following given version

- For 11.0 - `nvm install 12.18.2` and `nvm use 12.18.2`
- For 11.1 - `nvm install 20.10.0` and `nvm use 20.10.0`

Caution: Please make sure you have the Extensions Eslint anor Prettier Installed before coding in Angular. VS code will show as recommended Extensions when you are setting up the project. If you miss it by anhy chance, you can always check the Extensions and install as needed.

## Configuration

Modify [distribution.development.js](src\cm-app\distribution.development.js) to point to the correct WebAPI URL
For ex: To connect to WebAPI URL on DEV Server, map the window.\_distEnv.apiUrl like below

<!-- window.\_distEnv.apiUrl = 'https://webdev4/MidasWeb/PROVCMDIDB3/DEV11-1/WebAPI'; -->

window.\_distEnv.apiUrl = 'https://d97mdhidbcm02.midasnet.local/MidasWeb/D97MDHIDBCM02.MIDASNET.LOCAL/DEV11-1/WebAPI';
If you are testing the API changes from local host, then WebAPI URL should point to localhost:5001 and make sure swagger API is running on your local machine
window.\_distEnv.apiUrl = 'https://localhost:5001';

you can add more entries with the WebAPI URLs hosted on a different servers. Only one entry in the distribution.development.js file to be active

## Development server

Use `Launch ng serve & Chrome` from Run And Debug. The server will starts listening at http://localhost:4200/ and will launch Chrome instance for debugging.

## Code scaffolding

To add new module you will need to use Visual Studio as well and configure this project to connect to WebAPI at your local host.

1. Open legacy 'MidasQC11.sln' solution in Visual Studio from [local]/MidasPlus/MidasQC11.sln. Find correspinding legacy form and look at load and save data routines, you need Server.Get and Server.Set calls:

```vb
        Public Overrides Function FormDataLoad() As Boolean
            '...
            ' Load data into form from server
            MidasObj.Server.DrugTherapyGet(...)
            '...
        End Function

        Protected Overrides Function FormDataSave() As Boolean
            '...
            ' send data to database
            MidasObj.Server.DrugTherapySet(objDrugTherapy, MidasObj.SessionID)
            '...
        End Function
```

Open Midas Web API solution in Visual Studio. Find controller suited for your module (ask lead dev if you need to add new one) and add REST API entries for get and set calls:

Note: You will also need to add MidasFunctions.XXX codes to the root [RequiredPermissions] settings for over-all module (near top of file)

```csharp
        [RequiredPermissions(MidasFunctions.DTE | MidasFunctions.DTI)] // see below where to get those. Get allowed with both, entry and inquiry
        [HttpGet("[action]/{encounterID}/{episodeID}", Name = "GetDrugTherapy")] //We are using [action] and not trying to define url by hand
        public ExtendedScreenTuple<DrugTherapy> GetDrugTherapy(int encounterID, int episodeID, [FromQuery] bool inquiryMode)
        {
            var result = new ExtendedScreenTuple<DrugTherapy>() //Use Tuple if your form have User Fields. Otherwise you would be just using DrugTherapy
            {
                Data = this.DataAccessService.CacheFactory.DrugTherapyGet(encounterID, episodeID, this.Token.SessionId, inquiryMode)
            };

            //getting user fields
            if (!string.IsNullOrEmpty(result.Data.ExtScreenID))
            {
                result.ExtScreenData = this.DataAccessService.CacheFactory.ExtendedScreenGet(result.Data.ExtScreenID, inquiryMode);
            }

            return result;
        }

        [RequiredPermissions(MidasFunctions.DTE)] //its a Set, so if user only have Inquiry permission (DTI) he is not allowed to execute this code
        [HttpPost("[action]", Name = "SetDrugTherapy")]
        public int SetDrugTherapy([FromBody] ExtendedScreenTuple<DrugTherapy> drugTherapy)
        {
            if (drugTherapy.ExtScreenData != null)
            {
                drugTherapy.ExtScreenData.SessionID = this.Token.SessionId;
                this.DataAccessService.CacheFactory.ExtendedScreenSet(drugTherapy.ExtScreenData);
            }

            return this.DataAccessService.CacheFactory.DrugTherapySet(drugTherapy.Data, this.Token.SessionId);
        }
```

You can see functions we are using in Legacy solution within `MainMDI/GetFormInstance.vb' file, or, alternatively within Cache ^GUIMENU global.

```vb
                    Case "DTE", "DTI"
                        GetQualityForm = New DrugTherapy
```

Function that ends with 'E' typically means Entry (edit mode), 'I' is inquiry (read only / lookup mode)

2. Build and Run your WebAPI code.

Make sure distribution.development.js is pointing to localhost (see 'Configuration' section).
**Do no close console, keep it running.**

In Angular VS Code, using TERMINAL go to [cm-midas-api](projects\cm-midas-api) and execute `build.bat'.

- EXAMPLE: C:\[local directory]\projects\cm-midas-api> .\build.bat

- Note: Swagger code gen will add new models and update controller .ts files. **These files will need to be added to TFS by hand before commiting**.

This step requires Java Runtime 8 or higher to be installed.

- Caution: Please install Java Runtime 8 or higher. As of now we are using jdk-17.0.5 and Swagge-codegen-cli-3.0.36.jar Once you install Java run time, please make sure you have the Enviornment Variable JAVA_HOME setup to point to jdk version installed

- Note: Some times you may see some errors (if you are using PowerShell Terminal) while executing build.bat file. Just follow the suggestiion and type .\build.bat or Alternatively change the Terminal window to Command Prompt, then you will not see any errors and you can use build.bat command

3. Go to [care-management-functions.ts](src\cm-model\classes\care-management-functions.ts) Find class `CMFunctionsTree` and add static entry for your module:

```typescript
  public static DrugTherapy: CMModuleFunction = {
    IDEdit: MidasFunctions.DTE, // Midas function code for editing
    IDView: MidasFunctions.DTI, // Midas function code for inquiry
    FeatureLevel: FeatureLevel.Episode, // level of feature. Most of the modules are episode or encounter based. See the API Get call you added earlier. If its requires episode OID its episode based module.
    DefaultRoute: '/clinicaldatamanagement/drugtherapy/', //"high level module"/"your module"/
    MidFMNumber: 18, // look at extended screen definitions at the bottom of the .ts file. Use 0 if form does not have user fields
    GlobalReference: ['MIDDRUG', 'MIDDRUGE'], // look at extended screen definitions at the bottom of the .ts file. Do not specify if form does not have user fields
    GetPillKey: (functionCode: MidasFunctions, patientOID: number, encounterOID: number, episodeOID: number) => {
        // essentially a route parameters with '|' separator. If form is encounter based you do not have to include episode id
      return functionCode + '|' + patientOID + '|' + encounterOID + '|' + episodeOID;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions, patientOID: number, encounterOID: number, episodeOID: number) => {
        // Must match your route defined in routing module.ts in step #5 (below)
      return [baseRoute, functionCode, patientOID, encounterOID, episodeOID];
    },
  };
```

4. Add CMFunction into `functionList` class:

```typescript
    {
      FunctionCode: MidasFunctions.DTE,
      DisplayName: 'Drug Therapy Entry',
      ClickAction: 'openPatientLookup', //standard
      LookupOptions: {
        FormLevel: 'Encounter', //likely a case (there is no "episode" level option here)
      }, //lookup options have many optional fields. See other function entries for more samples.
    },
    {
      FunctionCode: MidasFunctions.DTI,
      DisplayName: 'Drug Therapy Inquiry',
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        ReadOnly: true, //Inquiry
      },
    },
```

Against each entry in functionList, there is a paramter "inDevelopmentStatus" which will be set to development if module is under development and should be set to QA if module is available for testing.
When a function or module is ready for deployment to production, The paramter 'inDevelopmentStatus' should be removed from the concerned module entry. Only then, for production package(or in REG), when environmentType in webapi config file is set to production, the module will be visible in angular application.
For example in below code, if support services should be available in QA, "inDevelopmentStatus" paramter to be set to QA and when it's ready for release, "inDevelopmentStatus" should be removed from object.

```typescript
 {
      DisplayName: 'Support Services Entry',
      FunctionCode: MidasFunctions.URSE,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        HideEventNumberField: true,
        ShowFacilitySearch: true,
      },
      inDevelopmentStatus: EnvironmentType.QA,
    },
     {
      DisplayName: 'Support Services Inquiry',
      FunctionCode: MidasFunctions.URSI,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        HideEventNumberField: true,
        ReadOnly: true,
        ShowFacilitySearch: true,
      },
      inDevelopmentStatus: EnvironmentType.QA,
    },
```

Modify `getMegaMenuNavigationMenu` or `getMegaMenuSMNavigationMenu` (for system management) functions by adding function code to appropriate SubMenus array for given parent module (e.g. 'Drug Therapy' goes within 'Quality Management' parent):

```typescript
          {
            FunctionCode: MidasFunctions.DTE,
          },
```

You only need to specify function code, the rest of information will be copied from `functionList` at runtime.

In case it is a new parent module, use 'Patient Information' as a model and update DisplayName, icon, and SubMenus array as needed.

````

5. Go to high level module folder (i.e. `src\cm-clinical-data-management`) and create subfolder for component named as your module. Then you can copy content of existing [drug therapy](src\cm-clinical-data-management\drug-therapy)
   folder and rename files as `your-module.component.*`. Open up component.ts file and lets go over what you have to change for your model.

```typescript
@Component() //change @Component to specify new selector and names

export class DrugTherapyComponent
  extends ModuleComponent<DrugTherapy, DrugTherapyStorageEntity> // First class is your main data model (generated at step 2). Second class needs to be defined similar to DrugTherapyStorageEntity, to specify what data you need to store for form to load when user clicks on pill to activate it
  implements OnInit
````

in constructor super() call, pass your new CMModuleFunction. Assign formName (you can get it in legacy VB.NET form, its usually looks like `Me.Name = "DrugTherapy"`)

```typescript
super(..., CMFunctionsTree.DrugTherapy, helpService);

this.formName = 'DrugTherapy';

```

Modify `saveForm()` call:

```typescript
  public async saveForm() {
    this.updateModelFromForm();

    this.theData.Comments = this.prepCommentForSave(this.theData.Comments); //if your model have comments

    this.beforeSave();

    let userFieldsValid = await this.isUserFieldsValid(); // if your form have user fields

    if (this.theForm.valid && userFieldsValid) {
      // Your Set data call from step #1
      this.qmApiService.setDrugTherapy({ Data: this.theData, ExtScreenData: this.extScreenData }).subscribe(
        (response) => {
          if (response !== -1) {
            this.afterSuccessfulSave();
          } else {
            this.toastr.error('Unable to save the form');
          }
        },
        (err) => this.handleError(err, 'Unable to save the form')
      );
    } else {
      this.processInvalidSave(QMEventTabs); //You may need to create another enum with list of tabs for your form
    }
  }
```

Add cleaning code for all your model arrays:

```typescript
  protected cleanUpForm(): void {
    this.clearEmpty(this.theData.AdverseReactions);
  }
```

Specify tabs for your form for all the **fields with Validators**:

```typescript
  protected getTabReferences(): { ByField } {
    return {
      ByField: {
        DateOfReference: QMEventTabs.General, // Create new enum for list of tabs like QMEventTabs used here
        Drug: QMEventTabs.General,
        AdverseReactions: QMEventTabs.General,
        Comments: QMEventTabs.Comments,
      },
    };
  }
```

Change return type to your storage model and modify `return` code:

```typescript
  protected getDataToStore(): DrugTherapyStorageEntity //change return type
   {
    this.updateModelFromForm();

    return {
      theData: this.theData,
      extScreenData: this.extScreenData,
      patient: this.patient,
    };
  }
```

Build and return your reactive form. All your editable dates, numbers, comments fields shuold have standard validators defined. Check original form and provide additional validations (i.e. for required fields)

```typescript
  protected getReactiveForm(): FormGroup {}
```

Modify for your secure comment field name(s) as defined in ^MIDIC(2077,"B") Cache global. Delete if your form does not have comments

```typescript
  protected async setSecureCommentsSettings() {
    this.secureOverride = this.authenticationService.hasFunctionOrWorklistFunctionSecurity('ESCM', true, false); //always the same

    //form dependant
    let response = await this.riskEventService.getSecureComment('DRUGTHERAPY.COMMENTS').toPromise();
    this.secureComments = !!response?.Secured;
  }
```

Change to your Get call from step #1

```typescript
  protected async loadTheData() {
    let response = await this.qmApiService
      .getDrugTherapy(this.encounterOID, this.episodeOID, this.isInquiryMode)
      .toPromise();
    this.theData = response.Data;
    // Some Cache Stored Procedures do not return the Patient OID nor Encounter OID for new entries.  Add, if applicable
    if (!this.theData.PatientOID) {
      this.theData.PatientOID = this.patientOID;
    }
    if (!this.theData.EncounterOID) {
      this.theData.EncounterOID = this.encounterOID;
    }
    this.extScreenData = response.ExtScreenData;
  }
```

Change parameter to your storage model type and assign stored values to form fields

```typescript
  protected assignDataFromStorage(storedData: DrugTherapyStorageEntity): void {
    this.theData = storedData.theData;
    this.extScreenData = storedData.extScreenData;
    this.patient = storedData.patient;
  }
```

6. Open `general.component.ts` file and update selector, type name and model types accordingly.

```typescript
@Component({
  selector: 'cm-drug-therapy-general',
})
export class DrugTherapyGeneralComponent extends MidasTabComponent<DrugTherapy>
```

7. Add additional tab sets here (details and examples TBD)

8. Open routing.module.ts for project module (i.e. `cm-quality-management-routing.module.ts`) and add route entries:

```typescript
  {
    path: 'drugtherapy/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID', // must match result of GetRouteParams() function from step #3
    component: DrugTherapyComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'drugtherapy/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID/:LockID', // the same plus lockid
    component: DrugTherapyComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
```

9. Open module.ts for project module and add (i.e. `cm-quality-management.module.ts`) and add all new components into `declaration` section:

```typescript
    DrugTherapyComponent, //this is your base component for module
    DrugTherapyGeneralComponent, //Drag Therapy have a tabset with 3 tabs, General, comments and User Fields.For each tab we are usually creating separate component. Comments and UserFields are already exists as reusable components.
```

10. Open main component.html and update tab sets to include new child components locators

```html
<cm-drug-therapy-general
  [theForm]="this.theForm"
  [submittedInvalid]="submittedInvalid"
  [theModel]="this.theData"
  [isInquiry]="isInquiryMode"
></cm-drug-therapy-general>
```

11. Update general.component.html to reflect new model / fields. You can use only few for initial test run.

## HTML layouts and validations

It is strongly recommended to launch the Legacy CM Desktop Application and go over the module that you are working on to understand the layout,functionality and for any Validation messages

If you have the UI Mock ups from the UX designer that should also work for the layout

We are using bootsrap grid system. The minimum set of attributes for controls is below

Notice `required` class for \* indicator on label. `form-icon-wrapper`is required class for div wrapping controls. `validation-row` div is only needed if field have validators in reactive form (required, syntax check etc)

formControlName should match with the name in the Model class generated from cm-midas-api for that component. For ex, formControlName `Acuity` should match with the property name `Acuity`in the interface `CriticalCare` for that component. Check cm-midas-api\model\criticalCare.ts file

Dictionary Fields: Most of the fields in the Application are Dictionary fields. if you don't have information on which dictionaries are used for your module, then open the Legacy module form and hover on the field. It will show you the Dictionary Number used. Take that number and Check the dictionaries.ts to file find the corresponding Dictionary. Ask for a Lead Developer if you need help.

```html
<div class="col-sm-6 col-lg-6 py-0 pl-0 pr-0">
  <div class="form-row left-padding">
    <div class="col-lg-3 col-md-12"><label class="required">Acuity</label></div>
    <div class="col-lg-9 col-md-12 form-icon-wrapper">
      <cm-text formControlName="Acuity" [cmclass]="isInvalid('Acuity') ? 'form-icon-field-invalid' : ''"></cm-text>
    </div>
  </div>
  <div class="row validation-row">
    <div class="col-lg-9 col-md-12 ml-auto">
      <span *ngIf="isInvalid('Acuity')" class="text-invalid pl-md-2 pl-lg-0">
        {{ validationError(theForm.get('Acuity'), 'Acuity') }}
      </span>
    </div>
  </div>
</div>
```

## Grid supports in tabs

To support grids in tabs, few extra steps will be needed.

1. Add storage and model fields into main component

```typescript
  public monitorsDataDict: DictLookupAndLookupResults; // one for each dictionary lookup column in all your grids
  public monitorsTemplate = {
    Monitor: [this.emptyDictEntry, this.customValidators.conditionallyRequired()],
    MonitorStartDate: [
      '',
      [
        this.customValidators.conditionallyRequired(),
        this.customValidators.dateSyntaxValidator(),
        this.customValidators.notAfterOtherDateValidator('MonitorEndDate', 'End Date'),
      ],
    ],
    MonitorEndDate: [
      '',
      [
        this.customValidators.dateSyntaxValidator(),
        this.customValidators.notBeforeOtherDateValidator('MonitorStartDate', 'Start Date'),
      ],
    ],
    MonitorTotalDays: [''],
  };
```

Notice you do not have to duplicate grid model in your `getReactiveForm()` override, just make sure its there defined as array. Next step will be taking care of it

```typescript
Monitors: this.fb.array([]),
```

2. Override onAssignmentFields procedure to push form controls for each record in your data (and make sure array for the data does exists)

```typescript
  protected onAssignedField(fromStorage?: boolean): void {
    this.assignArrayTemplate('Monitors', this.monitorsTemplate);
    this.assignArrayTemplate('Supports', this.supportsTemplate);

    super.onAssignedField(fromStorage);
  }
```

3. Override loading local dictionary (if your grid have dictionary lookup columns)

```typescript
  protected loadLocalDictionaries() {
    this.dictionaryService.getDictionaries([DictionaryEnum.CritMonitors]).pipe(
      tap((response: MultipleDictLookupResults[]) => {
        const responseLookup = from(response);

        this.monitorsDataDict = responseLookup
          .where((r) => r.DictNum === DictionaryEnum.CritMonitors)
          .first() as DictLookupAndLookupResults;
      })
    ).subscribe();
  }
```

4. In child component, add @Input fields

```typescript
  /** Monitors dictionary array. */
  @Input() monitorsDataDict: DictLookupAndLookupResults;
  /** Monitors grid template. */
  @Input() monitorsTemplate;
```

and add "minimum" row count for your grid (usually 3)

```typescript
this.initialNumOfRows.set('Monitors', 3);
```

5. In html layout of main component, bind grid fields to the child component inputs

```html
<cm-critical-care-support
  [monitorsDataDict]="monitorsDataDict"
  [monitorsTemplate]="monitorsTemplate"
  [moreOrLessButtonStateFlags]="moreOrLessButtonStateFlags" // this one comes from base, you need it if your grids supporting More / Less buttons
></cm-critical-care-support>
```

6. In html layout for child component, few things of notice

setting up CSS classes by calling `getGridClasses`

```html
<div
  class="grid-header-border bg-whiteback table-overflow"
  formArrayName="Monitors"
  [ngClass]="getGridClasses('Monitors')"
></div>
```

and validation row

```html
<div class="row validation-row" style="background: hsl(0, 0%, 100%)">
  <span *ngIf="this.isGridInvalid('Monitors')" class="text-invalid pl-2 ml-2">
    {{ this.gridValidationError(theForm.get('Monitors')) }}
  </span>
</div>
```

## More than 1 grid inside single tab component.

You have to specify grid name for `getCurrentRow('Supports')` (use it instead of `currentRow` property), `setCurrentRow(i, 'Supports')` and for inserting / deleting data calls, i.e. `pasteItem(i, item, 'Support', supportsTemplate, 'Supports')`.

## CPT Copyright

In case your Module need to display CPT Copyright messgae, do the following steps

1. Add the dependency for CommonPropertiesService in your Module constructor and pass the same to the super call.

```typescript
constructor(
    // ...other dependencies
    helpService: HelpService,
    commonPropertiesService: CommonPropertiesService,

  ) {
    super(
     // ...passing other dependencies to ModuleComponent class
      helpService,
      commonPropertiesService
    );
    this.formName = 'InfectionCtrl';
  }
```

2. And then you have to add the CPT copyright block to the bottom bar of your module template file

```html
<div class="container-fluid">
  <div class="row">
    <!-- CPT copyright block -->
    <div class="col lower-btn-row" *ngIf="cptCopyright$ | async">
      <div class="cpt-copyright" [innerHtml]="cptCopyright$ | async | sanitizeHtml"></div>
    </div>
    <div class="col">
      <div class="row">
        <!-- save/cancel button html -->
      </div>
      </div>
    </div>
  </div>
</div>
```

## Build

Run `npm run build` to build the project. The build artifacts will be stored in the `dist/` directory. Use the `--prod` flag for a production build.

## Running unit tests

Run `npm test` to execute the unit tests via [Karma](https://karma-runner.github.io).

## Running linter

Run `npm run lint` to execute the linter tool to analyze source code for programming errors, bugs, and stylistic errors.

## Maintain tab state(if any) on each pill

To maintain tab state, alloy sympl-tabs should be used.
sympl-tabs tag should be referenced with name "cmAlloyTabs" as below.

```html
<sympl-tabs #cmAlloyTabs has-separator="false" active-index="0" has-extended-separator="false"></sympl-tabs>
```

And then you have to call method 'setActiveTab'(defined in modulecompomemy.ts) from the component where previously visited tabs should be set to active.(This method should be called after DOm is completely loaded)

And then set selectedTab value to this.selectedTab to get the selectedTab from storage in getDataToStore() method.

## Grid sorting - p-table

1- p-table header configuration. In this config we are specifing the fieldname, its type and whether it's a dictionary lookup column

```typescript
 headerConfig: { field: string; dataType: 'string' | 'number' | 'date'; isDictionary?: boolean }[] = [
    { field: 'DateOfCertBegin', dataType: 'date' },
    { field: 'DateOfCertEnd', dataType: 'date' },
    { field: 'CertDays', dataType: 'number' },
    { field: 'TypeOfDaysCertified', dataType: 'string', isDictionary: true },
    { field: 'Status', dataType: 'string', isDictionary: true },
    { field: 'AuthorizationNo', dataType: 'number' },
    { field: 'ReferenceNo', dataType: 'number' },
  ];
```

2- This is the method we are using for custom sorting.
Argument list :
1 - custom sort event - p-table
2 - form array controls - Date we are using for p-table
3 - Header configuration

```typescript
   export
   // Custom sorting icon variables
   sortField: string = '';
   sortOrder: number = 1;

   customSort(event: SortEvent) {
    this.sortField = event.field;
    this.sortOrder = event.order;
    return Utilities.customSort(event, this.itemsFormArray?.controls, this.headerConfig);
  }
```

3- HTML Part

```html
  <p-tabl [value]="theForm.controls"  (onSort)="customSort($event)" [customSort]="true">
    <ng-template pTemplate="header">
      <tr class="align-required">
        <th
          class="border-gap date-width position-relative"
          [ngClass]="MandatoryControls ? 'required' : ''"
          pSortableColumn="DateOfCertBegin"
        >
          Start date
          <i
                  class="si-sm float-end"
                  [ngClass]="{
                    'si-arrow-up-down': sortField !== 'DateOfCertBegin' || sortOrder === null,
                    'si-arrow-up': sortField === 'DateOfCertBegin' && sortOrder === 1,
                    'si-arrow-down': sortField === 'DateOfCertBegin' && sortOrder === -1
                  }"
                ></i>
          <span class="border-space-between"></span>
        </th>
      </tr>
    </ng-template>
  </p-table>
```

## SelectFirstInvalidDirective

## This directive, SelectFirstInvalidDirective, is designed to automatically focus on the first invalid form field within a form when a condition is met. It can be particularly useful in forms where validation is crucial, helping users quickly identify and correct invalid inputs.

# Usage

# Add Directive to Your Component Template:

Add the directive selector appSelectFirstInvalid to a form or container where form fields are located. This directive will monitor the form and focus on the first invalid field based on the class form-icon-field-invalid.

Example:

```html
<form ([appSelectFirstInvalid])="isFormInvalid">
  <!-- Your form controls go here -->
</form>
```

## Input Properties:

## appSelectFirstInvalid: A required boolean input. When set to true, the directive will search for the first invalid form field and focus on it. Once it completes the action, the directive emits a false value.

## delay: An optional number input to introduce a delay (in milliseconds) before the directive focuses on the invalid field. Default is 0.

## Output Properties:

## appSelectFirstInvalidChange: An event emitter that emits false after the directive has focused on the first invalid field, allowing the parent component to reset the condition if needed.
