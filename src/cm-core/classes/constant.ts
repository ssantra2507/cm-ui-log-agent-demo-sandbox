/** constants for RDE module */
export class constantRDE {
  static riskRDE = 'Risk Remote Data Entry Definition';
  static employeeHealthRDE = 'Employee Health Remote Data Entry Definition';
  static patrelRDE = 'Pat Rel Remote Data Entry Definition';
  static UserFieldDefinition = 'User Field Definition';
  static FocusDefnRisk = 'FocusDefnRisk';
  static FocusDefnEmpHealth = 'FocusDefnEmpHealth';
  static FocusDefnPatRelations = 'FocusDefnPatRelations';
  static DuplicateMessage = ' is an existing Remote Data Entry name. Use another name.';
  static Name = 'Name';
  static Validcharacter = 'Enter the valid character.';
  static SucessSave = 'Successfully saved.';
  static CloseMessage = 'Would you like to save your changes before closing this page?';
  static UnsavedChanges = 'Unsaved Changes';
  static RdeNameToolTip =
    '(Mandatory) To select an existing RDE Definition, click the ellipsis button and select the RDE Definition you want to edit.';
}

export enum UFDTabs {
  'Fields',
  'Rules',
  'Form',
}
export enum RDETabs {
  'Fields',
  'Rules',
  'Description',
  'Form',
  'Save Options',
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
      name: 'Dictonary Lookup',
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
  static helpText = 'Help Text :';
  static facilityLookup = 'Facility Lookup Style :';
  static field = 'Field :';
}
