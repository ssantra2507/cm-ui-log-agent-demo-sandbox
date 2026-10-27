import { DictFilter, Dictionary } from 'projects/cm-midas-api';

/** constants for RDE module */
export class constantRDE {
  static riskRDE = 'Risk Remote Data Entry Definition';
  static employeeHealthRDE = 'Employee Health Remote Data Entry Definition';
  static patrelRDE = 'Pat Rel Remote Data Entry Definition';
  /** Short per-type names for the footer pill's main title. */
  static riskRDEPill = 'Risk RDE';
  static employeeHealthRDEPill = 'Employee Health RDE';
  static patrelRDEPill = 'Pat Rel RDE';
  /** A new definition opened from the combined listing (`RDED`), before its type is chosen. */
  static RDEDefinition = 'Remote Data Entry Definition';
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
  static patterns = 'Please enter only positive numbers';
  static required = 'Required';
  static invalidURL = 'Invalid URL';
  static passwordWarning =
    'Care Management will be closed after you change your password. Either cancel and save all your changes before returning to change your password, or discard your changes and continue to change your password now.';

  static passwordChanged = 'Password Changed';
  static passwordChangedMessage =
    'Your password has been changed. You will be redirected to log in with your new password.';
  static asterisksMessage = 'Asterisks indicate required fields.';
}

/** constants for RDE Parameter */

export class constantRDEParameter {
  static fieldValue = [
    {
      key: 'false',
      text: 'Drop Down Select',
    },
    {
      key: 'true',
      text: 'Dictionary Lookup',
    },
  ];

  static facility = [
    {
      key: 'Facility',
      text: 'Facility',
    },
    {
      key: 'EventDt',
      text: 'Event Date',
    },
    {
      key: 'AffectedInv',
      text: 'Affected Individual',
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

/**
 * Medical Records Definition (`MRS`, engg-task 11.12). Every title, pill and message says
 * `Medical Records Definition` (D-17) — legacy built its messages on the window caption
 * `Medical Records Quality Definition`, which is deliberately not carried forward.
 */
export class constantMedicalRecordsDefinition {
  static title = 'Medical Records Definition';
  /** Legacy `IsDefinitionNameDuplicate` (`FocusDefinition.vb:2672-2694`), with the D-17 noun. */
  static duplicateEntryMsg = 'is an existing Medical Records Definition name. Use another name.';
  /**
   * The most criteria of one response type a definition may hold (U10, Q5): every code is two letters
   * plus two digits (`YN01`–`YN99`), so a 100th would widen past what the legacy screens read.
   * Mirrored by `FocusController.MedicalRecordsMaxCriteriaPerResponseType`.
   */
  static maxCriteriaPerResponseType = 99;
  /** Legacy `FocusDefinition.vb:3525-3527`, verbatim except for the D-17 noun. */
  static responseTypeLimitMsg = (responseType: string): string =>
    `You are only allowed to enter a maximum of ${constantMedicalRecordsDefinition.maxCriteriaPerResponseType} ` +
    `${responseType} fields. You may want to continue this on a new Medical Records Definition.`;
  /** Legacy `FocusDefinition.vb:3596-3599`, verbatim. */
  static savedCriteriaDeleteMsg =
    'You cannot delete criteria that have previously been saved. You can deactivate criteria by clearing the Active checkbox.';
  /** Legacy `FocusDefinition.vb:3512-3520`, verbatim. */
  static savedCriteriaTypeLockedMsg =
    'You cannot change the response type of an existing (saved) criteria entry. Create a new entry with the correct response type and deactivate the old entry with the incorrect response type.';
  /** Legacy `FocusDefinition.vb:2832`. */
  static deleteConfirmEnd = ' will be deleted.';
  /** Legacy `FocusDefinition.vb:2841-2845`, with the D-17 noun. */
  static deleteCasesMid = ' contains data on ';
  static deleteCasesEnd = ' cases.  All Medical Records Definition data will be deleted.';
  static deletedToast = (name: string): string => `Medical Records Definition ${name} deleted`;
  static emptyCriteriaText =
    'No criteria added yet. You can copy criteria from an existing medical records definition or start a new fresh one.';
  static copyCriteriaLabel = 'Copy criteria from';
  static noActiveCriteriaText = 'No active criteria available.';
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
  static set = 'SET';
  static tab = 'TAB';
}

/**
 * The response types whose options come from a dictionary — exactly the three that `FunctionSubTabs` gives
 * the `Single/Multi-Select` sub-tab. For all three the dictionary is required (`FieldTabService`
 * .dictionaryRequiredForDictionaryTypes) and pre-filled with a default
 * (`FieldsTabV2Component.syncDefaultDictionary`), and the panel is opened so the default is visible rather
 * than silent (`CONFIG_REQUIRED_RESPONSE_TYPES`).
 */
export const DICTIONARY_BACKED_RESPONSE_TYPES: ReadonlySet<string> = new Set([
  constantSubTabs.dropDownSingleSelect,
  constantSubTabs.selectSingle,
  constantSubTabs.selectMultiple,
]);

/**
 * The dictionary a dictionary-backed row starts from when it has none of its own — written by
 * `FieldTabService.applyDefaultDictionary`, which is the single place that decides a row needs it.
 * Lives here rather than in one of its three callers (`FieldsTabV2Component`, the legacy
 * `FieldsTabComponent`, `ResponseSelectMultipleComponent`) because all three used to hold their own copy
 * of the literal, and a default that disagrees between the grid and its panel reads as the panel having
 * changed the user's dictionary.
 */
export const DEFAULT_FOCUS_DICTIONARY: Readonly<{ OID: number; Name: string; Code: string }> = {
  OID: 236,
  Name: 'FOCUS-SUBCRITERIA',
  Code: '',
};

export class quickMenu {
  static qcDisplay = 'Qualifying criteria for ';
}

export class deleteFMsg {
  static messageDel = ' Delete ';
  static messageDelEnd = '?';
  static messageNotDel = ' not deleted.';
  static caseStMsg = ' Data from ';
  static caseMidMsg = ' associated with ';
  static caseEMsg = ' will be deleted. Continue?';
  static indStartMsg = 'You must delete the indicator definitions ';
  static indEndMsg = ' before you can delete ';
  /** User Fields (`ESD`) delete confirm: `<name> contains data on <n> records. …` (legacy `UserFormDefinition.vb:8832`, Figma `17794:108465`). */
  static ufDataMidMsg = ' contains data on ';
  static ufDataEndMsg = ' records. All User Field data will be deleted. Are you sure you want to delete the record?';
  /** Appended for standard file numbers 90 / 91 (legacy `:8833-8835`). */
  static ufTemplateMsg =
    'Any online application template definitions referencing User Fields from this definition need to be updated due to this deletion.';
  /** Post-delete toast header (Figma `17639:111781`, its "delete" typo corrected). */
  static ufDeletedMsg = 'Your record has been deleted successfully';
}
export class warningMessages {
  static warningStart = 'Field name ';
  static responseTypeChangeWarning =
    ' has members associated with it. If you change the response type, the data in the Member Of column will be removed for each member.';
  static responseDeleteWarning =
    ' has members associated with it. If you delete it, the data in the Member Of column will be removed for each member.';
  static rdeGridDeleteWarning = ' has members associated with it. If you delete it, each member will also be deleted.';
  static activeChangeWarning =
    ' has members associated with it. If you deactivate it, each of the  members will also be deactivated.';
  static computaionStart = 'Cannot enter a ';
  static computaionChangeWarning = ' for a new Focus Definition. Save the Focus Definition first';
  static nonDraftModeWarning =
    'You cannot delete a Field Name that has previously been saved in non-Draft mode.<br> You can deactivate a Field Name by clearing the Active checkbox.';
  static DBFieldWarning = 'You can deactivate but not delete a member of a grid.';
  static savedFieldMemberOfStart = 'A saved Field Name cannot be added to a ';
  static savedFieldMemberOfEnd = ' Response Type.';
  static selectTermChange = 'If you change the Terms Radio Button value, current Subcriteria data will be deleted.';
  static subCriteriaDictionaryUnresolved =
    'The Subcriteria terms for this dictionary cannot be looked up. Select the dictionary again to retry.';
  static PatientExplorerWarningMessage =
    'No more than three fields may be saved as Patient Explorer <br/> display fields. Only the following will be saved:';
  static ProviderExplorerWarningMessage =
    'No more than three fields may be saved as Provider Explorer <br/> display fields. Only the following will be saved:<br/><br/>';
  static ProcessWarningMessage =
    'No more than three fields may be saved as process focus<br>lookup fields. Only the following will be saved:';
  static elapsWaringSave =
    'One or more calculated fields has been added or modified. <br/> Re-process calculated fields for this definition? <br/> The definition cannot be modified until the processing is complete.';

  static concurrentReviewMandatoryWarningPart1 = 'You must take an entry in the ';
  static concurrentReviewMandatoryWarningPart2 =
    'field before data can be saved. <br/> Any changes made to the data on this form were not saved.';
  static concurrentNextReviewDatePart1 = 'The review of ';
  static concurrentNextReviewDatePart2 = 'will be deleted.';
  static closeModelTitle = 'Unsaved Changes';
  static closeModelMessage = 'Would you like to save your changes before closing this page?';
  static responseButtonsCancelText = 'Cancel';
  static responseButtonsCancelValue = 'Cancel';
  static responseButtonsDiscardText = 'Discard Changes';
  static responseButtonsDiscardValue = 'Discard';
  static responseButtonsSaveText = 'Save Changes';
  static responseButtonsSaveValue = 'Save';
  static avoidNoTypeData =
    'An empty row has been detected in Avoidable/Denied Days grid. Data associated with this row will be deleted if you continue. Continue saving?';
  static avoidDenidDelete =
    'Are you sure you want to delete this Avoidable/Denied type </br> and  all its associated information? ';
}
export const fieldsTabComponentText = {
  getModalOptionsMessage1: 'Field Name ',
  getModalOptionsMessage2:
    ' has already been used. Names must be unique across all active and inactive fields and are case insensitive.',
  criteriaWarningMessage:
    'You must make an entry in the Field Name before data saved. Any changes made to data on this form were not saved.',
  responseWarningMessage:
    'You must make an entry in the Response Type field before data saved. Any changes made to data on this form were not saved.',
};
export const placeHolderText = {
  quality: 'Add the qualifying criteria for your focus study',
  qualityMedicalRecords: 'Add the qualifying criteria for your medical records definition',
  description: 'Use this form for reporting of all patient and non-patient fall events.',
};

export const defTypeArray = {
  RDED: 'Remote Data Entry Definition',
  RDEDR: 'Risk Remote Data Entry Definition',
  RDEDRI: 'Risk Remote Data Entry Definition',
  RDEEHE: 'Employee Health Remote Data Entry Definition',
  RDEEHEI: 'Employee Health Remote Data Entry Definition',
  RDEDP: 'Pat Rel Remote Data Entry Definition',
  RDEDPI: 'Pat Rel Remote Data Entry Definition',
  ESD: 'User Fields Definition',
  ESDI: 'User Fields Definition',
  // No `FDI` row: this map is keyed by the **route's** function code (see `setBreadCrumbValues`), and
  // `FDI` is Focus Definition *Import* — it never routes to a screen. Read-only Focus Definition routes
  // as `FD` and carries its mode on a flag.
  FD: 'Focus Definition',
  MRS: 'Medical Records Definition',
};
export interface theDataInterface {
  OID?: number;
  Draft?: boolean;
  LockID?: number;
  LockMessage?: string;
  Name?: string;
  StandardFileNumber?: string;
}

export const pageNotFound = {
  code: 404,
  header: 'File or directory not found.',
  detail:
    'The resource you are looking for might have been removed, had its name changed, or is temporarily unavailable.',
};

export interface CommentTemplateOptions {
  showTemplateSelection: boolean;
  templateOrigin: Dictionary;
  templateFunction;
  filterTemplates: DictFilter;
  id?: string;
  inSidebar?: boolean;
  showNewCommentLabel?: boolean;
  encounterOID?: string;
  functionCode?: string;
  patientOID?: string;
  episodeOID?: string;
}

export const TrackingLinkMessages = {
  InvalidURL: 'The tracking URL entered for this carrier is invalid',
  EmptyURL: 'This carrier does not have a tracking URL',
  EmptyTrackingNumber: 'Please enter a tracking number to track this shipment',
};
