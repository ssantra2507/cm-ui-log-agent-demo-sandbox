/** constants for RDE module */
export class constantRDE {
  static riskRDE = 'Risk Remote Data Entry Definition';
  static employeeHealthRDE = 'Employee Health Remote Data Entry Definition';
  static patrelRDE = 'Pat Rel Remote Data Entry Definition';
  static UserFieldDefinition = 'User Field Definition';
  static FocusDefnRisk = 'FocusDefnRisk';
  static FocusDefnEmpHealth = 'FocusDefnEmpHealth';
  static FocusDefinition = 'Focus Definition';
  static FocusDefnPatRelations = 'FocusDefnPatRelations';
  static DuplicateMessage = ' is an existing Remote Data Entry name. Use another name.';
  static Name = 'Name';
  static Validcharacter = 'Enter the valid character.';
  static SucessSave = 'Successfully saved.';
  static CloseMessage = 'Would you like to save your changes before closing this page?';
  static UnsavedChanges = 'Unsaved Changes';
  static defaultPromptValue = 120;
  static RdeNameToolTip =
    '(Mandatory) To select an existing RDE Definition, click the ellipsis button and select the RDE Definition you want to edit.';
}

/** constants for RDE Parameter */

export class constantRDEParameter {
  static fieldValue = [
    {
      id: 'false',
      name: 'Drop Down Select',
    },
    {
      id: 'true',
      name: 'Dictionary Lookup',
    },
  ];

  static facility = [
    {
      id: 'Facility',
      name: 'Facility',
    },
    {
      id: 'EventDt',
      name: 'Event Date',
    },
    {
      id: 'AffectedInv',
      name: 'Affected Individual',
    },
  ];

  static rdeParameter = 'Remote Data Entry Parameters';
  static SucessSave = 'Successfully saved.';
  static CloseMessage = 'Would you like to save your changes before closing this page?';
  static UnsavedChanges = 'Unsaved Changes';
  static risk = 'Risk';
  static patRelation = 'Patient Relations';
  static empHealth = 'Employee Health';
  static helpText = 'Help Text';
  static facilityLookup = 'Facility Lookup Style';
  static field = 'Field';
}

export class constantNumber {
  static thousandTwoHundred = 1200;
  static thousandFiveHundred = 1500;
  static twoThousand = 2000;
  static thousand = 1000;
  static thousandFortyTwo = 1042;
  static fourSeventyFour = 474;
  static twoThirty = 230;
  static eightForty = 840;
  static eightTen = 810;
  static fiveThirtyFive = 535;
}

export class constantFocusDefinition {
  static FocusDefinitionToolTip =
    'To select an existing Focus Definition, click the ellipsis button and select the Focus Definition you want to edit. To add a new Focus Definition, click the Add button and enter a name for the Focus Study. ';
  static PrimaryLabel = 'Focus';
  static SecondaryLabel = 'Name';
  static missedTypewarningmsg =
    'You must make an entry in the Type field before data can be saved. Any changes made to the data on this form were not saved.';
  static duplicateFocusDefinitionEntryMsg = 'is an existing Focus name. Use another name.';
}
export class constantSubTabs {
  static catagorical = 'CATAGORICAL';
  static categorical = 'CATEGORICAL';
  static checkbox = 'CHECKBOX';
  static combinedDateTime = 'COMBINED DATE/TIME';
  static computed = 'COMPUTED';
  static date = 'DATE';
  static dropDownSingleSelect = 'DROP DOWN SINGLE SELECT';
  static elapsedCombinedDaysTime = 'ELAPSED COMBINED DAYS/TIME';
  static elapsedDays = 'ELAPSED DAYS';
  static elapsedTime = 'ELAPSED TIME';
  static group = 'GROUP';
  static numeric = 'NUMERIC';
  static radioGroup = 'RADIO GROUP';
  static selectSingle = 'SELECT SINGLE';
  static space = 'SPACE';
  static text = 'TEXT';
  static time = 'TIME';
  static yesNo = 'YES/NO';
  static yesNoBlank = 'YES/NO/BLANK';
  static yesNoNABlank = 'YES/NO/NA/BLANK';
  static yesNoUnknown = 'YES/NO/UNKNOWN';
  static yesNoUnknownBlank = 'YES/NO/UNKNOWN/BLANK';
  static comments = 'COMMENTS';
  static grid = 'GRID';
  static selectMultiple = 'SELECT MULTIPLE';
  static wordProcessing = 'WORD PROCESSING';
  static multiText = 'MULTI-TEXT';
  static htmlCode = 'HTML CODE';
  static image = 'IMAGE';
  static label = 'LABEL';
  static set='SET';
}
