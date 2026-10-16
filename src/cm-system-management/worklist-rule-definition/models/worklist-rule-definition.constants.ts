import { SmarTrackEmail, SmarTrackMonitorType, SmarTrackRuleType } from 'projects/cm-midas-api';

/*
 * Worklist / Rule Definition (14.4, STDW) — every legacy literal the editor shows, in one place.
 *
 * Source: grc-cm-application-midasplus/SmarTrackWorklists/WorklistRuleDefn.vb (code-behind L2185-5675),
 * Utilities/CustomizeLogic.vb, SmarTrackInstructions.vb, Utilities/Utilities.vb (ErrorMessageStopSaveDisplay)
 * and FormFunctions/ModuleBaseForm.vb (HandleLockInfo). Texts are carried **verbatim**, including legacy
 * typos ("An Provider ..."); `vbCrLf` becomes `\n`. The message modal renders `[innerHTML]`, so callers pass
 * every text through `messageToHtml()` (the Part A dialog helper does that already).
 */

export const WRD_PAGE_TITLE = 'Worklist / Rule Definition';

/** Legacy message-box caption. */
export const WRD_DIALOG_TITLE = 'Midas';

/** Legacy help topic (Worklist Manual §2, `Worklists_02_WorklistRuleDefinition.2.01-2.05.html`). */
export const WRD_HELP_KEY = 'Section 2:Worklist/Rule Definition';

/** `SmarTrackRuleType` values this editor builds (the `New Rule` menu, WorklistRuleDefn.vb L4083-4093). */
export type EditableRuleType = Extract<SmarTrackRuleType, 'Worklist' | 'Focus' | 'PatientTrackingList'>;

export const NEW_RULE_MENU: { key: EditableRuleType; text: string }[] = [
  { key: 'Worklist', text: 'Worklist' },
  { key: 'Focus', text: 'Focus' },
  { key: 'PatientTrackingList', text: 'Patient Tracking List' },
];

/** Caption suffix per rule type (`mnuBuildNew_MenuClick` L2436-2446, `LoadRule` L5310/5354/5385). */
export const RULE_TYPE_TITLE_SUFFIX: Record<EditableRuleType, string> = {
  Worklist: ' - Worklist',
  Focus: ' - Focus',
  PatientTrackingList: ' - Patient Tracking List',
};

/** `dicCopyRule.FilterParameter` and the `sParam` of the Module/Multiple filters, per rule type. */
export const RULE_TYPE_FILTER_PARAMETER: Record<EditableRuleType, string> = {
  Worklist: '4',
  Focus: '5',
  PatientTrackingList: '6',
};

/** Legacy `cboMonitor` items (`LoadRule` L5214-5219). Elapsed Time exists for Worklist rules only. */
export type MonitorKey = 'Registrant' | 'Encounter' | 'Module' | 'Multiples' | 'Indicator' | 'Elapsed Time';

export const MONITOR_KEYS: MonitorKey[] = ['Registrant', 'Encounter', 'Module', 'Multiples', 'Indicator', 'Elapsed Time'];

/** `UpdateData` L4165-4203: the Monitor combo text → `SmarTrackMonitorType` (enum NAME on the wire). */
export const MONITOR_TYPE_BY_KEY: Record<MonitorKey, SmarTrackMonitorType> = {
  Registrant: 'MonitorRegistrants',
  Encounter: 'MonitorEncounters',
  Module: 'MonitorModule',
  Multiples: 'MonitorMultiple',
  Indicator: 'MonitorIndicator',
  'Elapsed Time': 'MonitorElapsedTime',
};

/** `^MIDIC(2050)` target-table pointers legacy writes for the two fixed monitors (L4167-4171, L3658-3664). */
export const TARGET_TABLE_REGISTRANT = 103;
export const TARGET_TABLE_ENCOUNTER = 116;

/** Send E-mail combos (`cboSendEMail` / `cboSendEMailProvider` items, L1689 / L1959). */
export const SEND_EMAIL_OPTIONS: { key: SmarTrackEmail; text: string }[] = [
  { key: 'No', text: 'No' },
  { key: 'Daily', text: 'Daily' },
  { key: 'MultipleTimes', text: 'Each Occurrence' },
];

/** Recipients grid `E-mail Option` list (resx `grdOtherEmailRecipients`: `Daily^Each Occurrence`). */
export const RECIPIENT_EMAIL_OPTIONS: { key: SmarTrackEmail; text: string }[] = [
  { key: 'Daily', text: 'Daily' },
  { key: 'MultipleTimes', text: 'Each Occurrence' },
];

/** Follow-up Date grid `Attribute` list (resx `grdFollowupDate`: `After^Before`). */
export const FOLLOWUP_ATTRIBUTE_OPTIONS: { key: string; text: string }[] = [
  { key: 'After', text: 'After' },
  { key: 'Before', text: 'Before' },
];

/** Elapsed values grid `Operator` list (resx `grdElapCombo` column 1: `=,<,>`). */
export const ELAPSED_OPERATOR_OPTIONS: { key: string; text: string }[] = [
  { key: '=', text: '=' },
  { key: '<', text: '<' },
  { key: '>', text: '>' },
];

/** The VWL target that forces Appear More Than Once (L2189, L3812). */
export const AHRQ_PSO_ACUTE_CARE = 'Midas AHRQ PSO ACUTE CARE';

/** Label of the elapsed-time text box, which the legacy messages are built from (L3703-3715). */
export const ELAPSED_TIME_LABEL = 'Follow-up After';

/** Reserved system code pattern (`txtCode_Validating`, L2737). */
export const RESERVED_CODE_PATTERN = /^[A-Z0-9]*[:]\d{3}(.*)?$/;

/** Is Like value characters (`GrdBeforeColUpdate`, L2905). */
export const IS_LIKE_PATTERN = /^[A-Za-z0-9%\\_.]*$/;

/** Elapsed Time text box (`FormDataSave`, L3704). */
export const ELAPSED_TIME_PATTERN = /^[0-9]{0,}\.{0,1}[0-9]{0,2}$/;

/** Group-name characters legacy refuses (`tvwConditions_AfterLabelEdit`, CustomizeLogic.vb L954). */
export const INVALID_GROUP_NAME_CHARACTERS = ['@', '.', ',', '!'];

/** Instructions popup max length (`wpInstructions.MaxLength`, SmarTrackInstructions.vb L108). */
export const INSTRUCTIONS_MAX_LENGTH = 32500;

/** Text-box max lengths from the designer. */
export const MAX_LENGTH = {
  description: 65,
  code: 15,
  title: 60,
  sampleRate: 5,
  elapsedTime: 5,
  followupDays: 3,
  elapsedDays: 10,
  elapsedHours: 10,
  conditionValue: 32500,
} as const;

/**
 * Secure-comment field id for the Instructions popup (CF-006, `secure-comments-pattern.md` §1: derived as
 * `<ServerClasses class>.<field>`). `WorklistText` is the **Title** text box (`txtIDAs`, a plain TextBox,
 * `UpdateData` L4258), not a comment control, so it has no secure-comment id.
 */
export const SECURE_INSTRUCTIONS_ID = 'SMARTRACKRULES.INSTRUCTIONS';

/** Comment-security override function (`Permissions.cs` ESCM). */
export const SECURE_OVERRIDE_FUNCTION = 'ESCM';

export const WRD_MESSAGES = {
  /** `ModuleBaseForm.HandleLockContention` L2329. */
  lockInquirySuffix: 'Function will be converted to Inquiry mode.',
  /** `Utilities.ErrorMessageStopSaveDisplay` L1114. */
  stopSaveSuffix: 'Any changes made to the data on this form were not saved.',
  /** L2763-2764. */
  nameDuplicate: 'A term already exists with this name.\n\nProceed?',
  /** L2729-2730. */
  codeDuplicate: (holder: string): string => `This code is already assigned to ${holder}.`,
  /** L2738. */
  codeReserved: 'Codes of form "...:nnn..." are reserved for system rules. Use another pattern for your code.',
  /** L2679. */
  titleDuplicate: 'This worklist title already exists. Duplicate worklist titles are not allowed.',
  /** L2700-2701 (dialog form, with the legacy line break). */
  sampleRate: 'Sample rate must be greater than 0 and \nnot greater than 100.',
  /** The same text on one line, for the inline field error. */
  sampleRateInline: 'Sample rate must be greater than 0 and not greater than 100.',
  /** `JoinRadioButtons_CheckChanged` L2265-2267. */
  customLogicReset: (op: 'And' | 'Or'): string =>
    'This indicator contains custom condition logic.\n' +
    `This operation will remove that logic and reset the condition operators to ${op}.\n` +
    'Click OK to continue or choose Cancel to halt this operation and keep the existing logic.',
  /** L2906-2907. */
  isLike:
    'The Is Like value can have any combination of alpha-numeric characters\n' +
    ' and the following characters: "%", "_", and "\\".',
  /** L2876. */
  elapsedOperator: 'Entry must be "<","=", or ">"',
  /** L3642-3644 (shown with the stop-save suffix). */
  focusLevel:
    'You have selected to monitor a patient-level table, and you have selected an encounter-level focus. ' +
    'To monitor a patient-level table, select a patient-level focus.',
  /** L3671-3678. */
  monitorTableChanged:
    'Any change you make in the Monitor table after cases\n' +
    'have been assigned to the Worklist can create\n' +
    'unexpected duplicate Worklist entries.\n' +
    '\n' +
    'It is recommended that, after saving this rule, you delete\n' +
    'all existing related entries in Worklist/Rule Processing.\n' +
    '\n' +
    'Save anyway?',
  /** L3686-3693. */
  appearMoreThanOnceChanged:
    'Any change you make in the Appear More Than Once\n' +
    'checkbox after cases have been assigned to the Worklist\n' +
    'can create unexpected duplicate Worklist entries.\n' +
    '\n' +
    'It is recommended that, after saving this rule, you delete\n' +
    'all existing related entries in Worklist/Rule Processing.\n' +
    '\n' +
    'Save anyway?',
  /** L3705. */
  elapsedDecimals: (label: string): string => `The ${label} number cannot have more than two decimal places.`,
  /** L3711. */
  elapsedPositive: (label: string): string => `The ${label} must be greater than 0`,
  /** L3727-3729. */
  noPrimaryAssignee:
    'There is no Primary Assignee. This worklist\nwill appear for all worklist users.\n\nSave without Primary Assignee?',
  /** L3745 (stop-save). */
  followupNoReferenceDate: 'You must define a reference date if you wish follow-up date data to apply.',
  /** L3750 (stop-save). */
  followupDaysMissing: 'Follow-up date days not entered.',
  /** L3755 (stop-save). */
  followupAttributeMissing: 'Follow-up date attribute not entered.',
  /** L2318, L2655, L3766, L3780, L3555, L3590. */
  noEmailChangedToNo: (name: string): string =>
    `${name} does not have an e-mail address defined. Send E-mail option will be changed to "No".`,
  /** L2324, L3771. */
  employeeRequiredChangedToNo:
    'An employee must be assigned before a Send E-mail option other than "No" can be chosen. Send E-mail option will be changed to "No".',
  /** L2651 (combo change; the value is NOT reset). */
  employeeRequiredEnterRecipient:
    'An employee must be assigned before a Send E-mail option other than "No" can be chosen. Please enter an e-mail recipient or cancel to exit without saving.',
  /** L3562, L3786 — legacy typo "An Provider" kept verbatim. */
  providerRequiredChangedToNo:
    'An Provider must be assigned before a Send E-mail option other than "No" can be chosen. Send E-mail option will be changed to "No".',
  /** L3584 (combo change; the value IS reset to No). */
  providerRequiredEnterRecipient:
    'A Provider must be assigned before a Send E-mail option other than "No" can be chosen. Please enter an e-mail recipient or cancel to exit without saving.',
  /** `grdOtherEmailRecipients_BeforeColUpdate` L3487. */
  recipientNoEmail: (name: string): string => `${name} does not have an e-mail address defined.`,
  /** L3812. */
  ahrqPso: `Check "Appear More Than Once" when the Virtual Worklist Target is "${AHRQ_PSO_ACUTE_CARE}".`,
  /**
   * Executor decision (T15f): the T16 Process Rule popup is out of scope, so after saving a Monitor =
   * Indicator rule the user is told where to process it instead.
   */
  indicatorNotProcessedNightly:
    'Rules that monitor indicators are not processed nightly. To process this rule, use Rule & Indicator Processing → Indicator-based Rules.',
  /** Executor decision (T15f, header table "Confirm modal, then the SmarTrackDefnDelete confirm loop"). */
  deleteConfirm: 'Are you sure you want to delete this rule?',
  /** Executor decision: a restored draft could not be re-applied because the rule is now locked. */
  draftDiscardedLocked: 'Your unsaved changes to this rule were discarded because another user now holds the rule.',
} as const;

/** CustomizeLogic.vb messages, verbatim. */
export const LOGIC_MESSAGES = {
  /** `FormDataLoad` L802. */
  twoOrMoreConditions: 'Customized logic can only be defined on two or more conditions.',
  /** `ConditionsCheck` L441. */
  groupHasNoConditions: (groupName: string): string => `${groupName} has no conditions.`,
  /** `GroupNameIsDuplicate` L269. */
  groupNameDuplicate: (name: string): string => `${name} is already defined.`,
  /** `MoveNodeUp` / `MoveNodeDown` L194, L401. */
  moveNotAllowed: 'Attempted move is not allowed.',
  /** L979. */
  invalidCharacters: 'Invalid description.\nInvalid characters are: @ . ,!',
  /** L986. */
  blankLabel: 'Invalid description.\nThe label cannot be blank.',
} as const;

/** Legacy condition-tree texts (`LoadConditions` / `UpdateConditionValues`), leading padding trimmed. */
export const CONDITION_TEXTS = {
  addNewCondition: '<Add New Condition>',
  hasValue: 'Has Value:',
  hasValueOr: 'Or:',
  notHasValue: 'Does Not Have Value:',
  notHasValueNor: 'Nor:',
  contains: 'Contains:',
  notContains: 'Does Not Contain:',
  orContains: 'Or Contains:',
  norContains: 'Nor Contains:',
  orHasValue: 'Or Has Value:',
  norHasValue: 'Nor Has Value:',
  isNotEntered: 'Is Not Entered',
  notPrefix: 'NOT ',
} as const;

/** New-group caption (`btnAddGroup_Click` L927). */
export const GROUP_NAME_PREFIX = 'Group Condition ';
