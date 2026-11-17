import { SmarTrackEmail, SmarTrackMonitorType, SmarTrackRuleType } from 'projects/cm-midas-api';
import { SMARTRACK_HEADER_MSG } from 'src/cm-core/classes/smartrack-definition-header-checks';

/*
 * Worklist / Rule Definition (14.4, STDW) — every legacy literal the editor shows, in one place.
 *
 * Carried from the WRD reference branch (`origin/Feature_Work_Rule_Def`), then trimmed to what the
 * landing + per-rule editor (engg-task 14.4 rev 2026-10-19) uses: the condition-tree / Customize Logic /
 * Instructions-popup literals went with those components (the shared `cm-st-condition-builder` owns
 * condition texts now).
 *
 * Source: grc-cm-application-midasplus/SmarTrackWorklists/WorklistRuleDefn.vb (code-behind L2185-5675),
 * SmarTrackInstructions.vb, Utilities/Utilities.vb (ErrorMessageStopSaveDisplay) and
 * FormFunctions/ModuleBaseForm.vb (HandleLockInfo). Legacy texts are carried **verbatim**, including legacy
 * typos ("An Provider ..."); `vbCrLf` becomes `\n`. Callers pass every text through `messageHtml()` because
 * the message modal renders `[innerHTML]`.
 */

export const WRD_PAGE_TITLE = 'Worklist / Rule Definition';

/** The pill / form name (`ModuleComponent.formName`). */
export const WRD_FORM_NAME = 'Worklist / Rule Definition';

/** Legacy message-box caption. */
export const WRD_DIALOG_TITLE = 'Midas';

/**
 * Help topic key, `<legacy folder>_<form>` (engg-task T-3, as Indicator Definition's
 * `SmarTrackReporting_IndicatorRuleDefn`), resolved by `HelpService.getTopicMapID`.
 */
export const WRD_HELP_KEY = 'SmarTrackWorklists_WorklistRuleDefn';
/** `SmarTrackRuleType` values this editor builds (the `New Rule` menu, WorklistRuleDefn.vb L4083-4093). */
export type EditableRuleType = Extract<SmarTrackRuleType, 'Worklist' | 'Focus' | 'PatientTrackingList'>;

export const EDITABLE_RULE_TYPES: readonly EditableRuleType[] = ['Worklist', 'Focus', 'PatientTrackingList'];

export const isEditableRuleType = (value: unknown): value is EditableRuleType =>
  EDITABLE_RULE_TYPES.includes(value as EditableRuleType);

/** Target label per rule type (landing Create ▾, header tag, editor title — engg-task landing row 5, D-3). */
export const RULE_TYPE_LABEL: Record<EditableRuleType, string> = {
  Worklist: 'Worklist Rule',
  Focus: 'Focus Rule',
  PatientTrackingList: 'Patient Tracking List',
};

/** Create ▾ items, in the legacy New Rule order, with the target icons (engg-task landing row 5). */
export const NEW_RULE_MENU: ReadonlyArray<{ key: EditableRuleType; text: string; icon: string }> = [
  { key: 'Worklist', text: RULE_TYPE_LABEL.Worklist, icon: 'si-clipboard-list' },
  { key: 'Focus', text: RULE_TYPE_LABEL.Focus, icon: 'si-target' },
  { key: 'PatientTrackingList', text: RULE_TYPE_LABEL.PatientTrackingList, icon: 'si-users' },
];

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

/** The helper line under each Monitor level option (prototype `MONITOR_OPTIONS`; engg-task Component gap 2). */
export const MONITOR_HELP: Record<MonitorKey, string> = {
  Registrant: 'Evaluates once per patient — de-duplicates automatically.',
  Encounter: 'Evaluates once per visit — de-duplicates automatically.',
  Module: 'Evaluates each event or form entry in the selected module.',
  Multiples: 'Evaluates each value in a multi-select field within the selected module.',
  Indicator: 'Monitors against a specific indicator in the selected module.',
  'Elapsed Time': 'Tracks elapsed time against a threshold in the selected module.',
};

/** `^MIDIC(2050)` target-table pointers legacy writes for the two fixed monitors (L4167-4171, L3658-3664). */
export const TARGET_TABLE_REGISTRANT = 103;
export const TARGET_TABLE_ENCOUNTER = 116;

/**
 * Send email options (`cboSendEMail` / `cboSendEMailProvider`, L1689 / L1959) with the target labels
 * (D-20: `No`→`None`, `Each Occurrence`→`Each occurrence`, `Daily`→`Daily digest`). The wire values stay the
 * legacy `SmarTrackEmail` names.
 */
export const SEND_EMAIL_OPTIONS: { key: SmarTrackEmail; text: string }[] = [
  { key: 'No', text: 'None' },
  { key: 'MultipleTimes', text: 'Each occurrence' },
  { key: 'Daily', text: 'Daily digest' },
];

/** Recipients `E-mail Option` list (resx `grdOtherEmailRecipients`: `Daily^Each Occurrence`), target labels. */
export const RECIPIENT_EMAIL_OPTIONS: { key: SmarTrackEmail; text: string }[] = [
  { key: 'MultipleTimes', text: 'Each occurrence' },
  { key: 'Daily', text: 'Daily digest' },
];

/** Follow-up Date `Attribute` (resx `grdFollowupDate`: `After^Before`), as a Before / After radio (D-11). */
export const FOLLOWUP_ATTRIBUTE_OPTIONS: { key: string; text: string }[] = [
  { key: 'Before', text: 'Before' },
  { key: 'After', text: 'After' },
];

/** The VWL target that forces Appear More Than Once (L2189, L3812). */
export const AHRQ_PSO_ACUTE_CARE_CODE = 'PSO-AC';

/** Label of the elapsed-time text box, which the legacy messages are built from (L3703-3715). */
export const ELAPSED_TIME_LABEL = 'Follow-up After';

/** Elapsed Time text box (`FormDataSave`, L3704). */
export const ELAPSED_TIME_PATTERN = /^[0-9]{0,}\.{0,1}[0-9]{0,2}$/;

/** Instructions popup max length (`wpInstructions.MaxLength`, SmarTrackInstructions.vb L108). */
export const INSTRUCTIONS_MAX_LENGTH = 32500;

/** Notes limit — the same 32 500 as Indicator Definition's `INDICATOR_NOTES_MAX` (engg-task Settings row 11). */
export const NOTES_MAX_LENGTH = 32500;

/** Text-box max lengths from the designer. */
export const MAX_LENGTH = {
  description: 65,
  code: 15,
  title: 60,
  sampleRate: 5,
  elapsedTime: 5,
  followupDays: 3,
} as const;

/**
 * Secure-comment field id for Instructions (CF-006, `secure-comments-pattern.md` §1: derived as
 * `<ServerClasses class>.<field>`). `WorklistText` is the **Title** text box (`txtIDAs`), not a comment.
 */
export const SECURE_INSTRUCTIONS_ID = 'SMARTRACKRULES.INSTRUCTIONS';

/** Comment-security override function (`Permissions.cs` ESCM). */
export const SECURE_OVERRIDE_FUNCTION = 'ESCM';


export const WRD_MESSAGES = {
  ...SMARTRACK_HEADER_MSG,
  /** L2679. */
  titleDuplicate: 'This worklist title already exists. Duplicate worklist titles are not allowed.',
  /** `Utilities.ErrorMessageStopSaveDisplay` L1114. */
  stopSaveSuffix: 'Any changes made to the data on this form were not saved.',
  /** The same text as L2700-2701 on one line, for the inline field error. */
  sampleRateInline: 'Sample rate must be greater than 0 and not greater than 100.',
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
    'Any change you make in the "Create one entry per qualifying\n' +
    'occurrence" checkbox after cases have been assigned to the Worklist\n' +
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
  positiveNumber: 'Enter a positive number',
  positiveInteger: 'Enter a positive integer',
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
    `${name} does not have an e-mail address defined. Send E-mail option will be changed to "None".`,
  /** L2324, L3771. */
  employeeRequiredChangedToNo:
    'An employee must be assigned before a Send E-mail option other than "None" can be chosen. Send E-mail option will be changed to "None".',
  /** L2651 (combo change; reset to None — legacy kept the value). */
  employeeRequiredEnterRecipient:
    'An employee must be assigned before a Send E-mail option other than "None" can be chosen. Please enter an e-mail recipient or cancel to exit without saving.',
  /** L3562, L3786 — legacy typo "An Provider" kept verbatim. */
  providerRequiredChangedToNo:
    'An Provider must be assigned before a Send E-mail option other than "None" can be chosen. Send E-mail option will be changed to "None".',
  /** L3584 (combo change; the value IS reset to No). */
  providerRequiredEnterRecipient:
    'A Provider must be assigned before a Send E-mail option other than "None" can be chosen. Please enter an e-mail recipient or cancel to exit without saving.',
  /** `grdOtherEmailRecipients_BeforeColUpdate` L3487. */
  recipientNoEmail: (name: string): string => `${name} does not have an e-mail address defined.`,
  /** L3812. */
  ahrqPso: (name: string): string =>
    `Check "Create one entry per qualifying occurrence" when the Virtual Worklist Target is "${name}".`,
  /** Process Rule pop-up note (`ProcessMonitorIndicatorRule.designer.vb` `lblNote`, legacy wording, 14.4a Q4). */
  processRuleNote:
    'Rules that monitor indicators are not processed nightly. To process this rule later, use Worklist/Rule processing.',
  /** Not legacy (14.4a Q10): IRIS deletes the rule's entries for every month, not only the processed range. */
  processRuleRemoveConfirm:
    'All existing worklist entries for this rule will be removed (for every month, not only the months being processed). Pending entries are kept.\n\nContinue?',
  /** Not legacy: the server asked to confirm a delete without saying what to confirm. */
  deleteConfirm: 'Are you sure you want to delete this rule?',
  /** Not legacy (target D-7): a monitor change on a rule with a module or conditions resets them. */
  monitorChangeConfirm: 'Changing the monitor level clears the selected module and all conditions.\n\nContinue?',
  /** Not legacy (bug 1789066). */
  assignToProviderConfirm:
    'Switching to Provider clears the selected employee, its Send email option and any other email recipients.\n\nContinue?',
  assignToEmployeeConfirm: 'Switching to Employee clears the selected provider and its Send email option.\n\nContinue?',
  /** Not legacy: the Get returned no lock and no lock message — editing would be unprotected. */
  lockNotTaken: 'This rule could not be locked for editing.',
  /** Landing: a stale open editor would otherwise save a deleted record back. */
  closeBeforeDelete: 'Close the open rule before deleting it.',
} as const;
