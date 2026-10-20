import {
  DictTerm,
  SmarTrackEmail,
  SmarTrackFollowupAttribute,
  SmarTrackMonitorType,
  SmarTrackRulesEMailRecipient,
  SmarTrackRules,
  SmarTrackRulesQualifyingConditions,
} from 'projects/cm-midas-api';
import {
  EditableRuleType,
  MONITOR_KEYS,
  MONITOR_TYPE_BY_KEY,
  MonitorKey,
  TARGET_TABLE_ENCOUNTER,
  TARGET_TABLE_REGISTRANT,
} from './worklist-rule-definition.constants';
import { DictValue, emptyRuleFormValue, hasTerm, RecipientRowValue, RuleFormValue } from './worklist-rule-definition.model';

/*
 * Carried verbatim from the WRD reference branch, then extended with the modern-only `Note` (D-15).
 *
 * The round-trip contract of the editor (engg-task 14.4 "Legacy round-trip contract", CF-018 / CF-027):
 * `ruleToFormValue` is legacy `LoadRule` (WorklistRuleDefn.vb L5193-5586) and `buildRulePayload` is legacy
 * `UpdateData` (L4160-4330). Both are pure so the save-mapper spec can pin every member.
 *
 * `UpdateData` mutates the loaded `mSTRule` in place, so every member the form does not own (LockID,
 * IndicatorToMonitor on a non-indicator rule, the indicator-only members, …) is sent back as it was read.
 * `buildRulePayload` reproduces that by starting from a copy of the loaded (or copied) rule.
 */

const toEmail = (value: SmarTrackEmail | '' | null | undefined): SmarTrackEmail =>
  value === 'Daily' || value === 'MultipleTimes' ? value : 'No';

const toTerm = (value: DictValue | undefined): DictTerm | null =>
  hasTerm(value) ? { OID: Number(value.OID), Name: value.Name ?? '' } : null;

const termValue = (term: DictTerm | null | undefined, stripAt = false): DictValue =>
  term && Number(term.OID) > 0
    ? { OID: Number(term.OID), Name: stripAt ? (term.Name ?? '').replace(/@/g, '') : term.Name ?? '', Code: term.Code ?? '' }
    : null;

/** `SmarTrackMonitorType` → the Monitor combo item (`LoadRule` L5233-5246). */
export const monitorKeyOf = (type: SmarTrackMonitorType | null | undefined): MonitorKey | '' =>
  MONITOR_KEYS.find((key) => MONITOR_TYPE_BY_KEY[key] === type) ?? '';

/** Rule type of a loaded rule, restricted to the three this editor builds. */
export const editableRuleType = (rule: SmarTrackRules | null | undefined): EditableRuleType | null => {
  const type = rule?.TypeOfRule;
  return type === 'Worklist' || type === 'Focus' || type === 'PatientTrackingList' ? type : null;
};

/**
 * Loaded rule → form value (`LoadRule`). `null` rule = a brand-new rule, which gets the legacy defaults
 * (Active, Sample Rate 100, Remove Worklist Entries checked — L5306-5308).
 */
export const ruleToFormValue = (rule: SmarTrackRules | null | undefined, ruleType: EditableRuleType): RuleFormValue => {
  const value = emptyRuleFormValue();
  if (!rule) {
    return value;
  }
  const monitor = monitorKeyOf(rule.MonitorType);
  value.Description = rule.Name ?? '';
  value.Code = rule.Code ?? '';
  // D-15: modern-only `Note` (IRIS ^MIDIC(136,LFN,12)); legacy `ServerClasses.SmarTrackRules` has no such member.
  value.Notes = rule.Note ?? '';
  value.Monitor = monitor;
  if (monitor === 'Module' || monitor === 'Multiples' || monitor === 'Elapsed Time') {
    // L5250: the target table name is shown with `@` removed — and saved back that way (L4174).
    value.Module = termValue(rule.TargetTable, true);
  } else if (monitor === 'Indicator') {
    value.Module = termValue(rule.IndicatorToMonitor);
  }
  value.ReferenceDate = termValue(rule.ReferenceDateVar);
  if (monitor === 'Elapsed Time') {
    value.ElapsedField = termValue(rule.ElapsedTimeVarToMonitor);
    value.ElapsedTime = rule.ElapsedTime ?? '';
    // L5287-5288: an elapsed-time rule has no Reference Date.
    value.ReferenceDate = null;
  }
  value.SampleRate = rule.SampleRate ?? '';
  value.Active = !!rule.Active;
  value.AllowRemove = !!rule.RemoveNonQualifiedRules;
  value.AutoComplete = !!rule.AutocompleteWL;
  if (ruleType === 'Focus') {
    value.Focus = termValue(rule.FocusFile);
  }
  if (ruleType === 'Worklist') {
    if ((rule.FollowupDays ?? '') !== '') {
      value.FollowupDays = rule.FollowupDays;
      value.FollowupAttribute = rule.FollowupAttribute === 'Before' ? 'Before' : rule.FollowupAttribute === 'After' ? 'After' : '';
    }
    value.Title = rule.WorklistText ?? '';
    value.AppearMoreThanOnce = !!rule.WorklistDupsOK;
    value.AssignTo = termValue(rule.Reviewer);
    value.ProviderAssignTo = termValue(rule.AssignedToProvider);
    value.AccessFunction = termValue(rule.DefaultFunction);
    value.VirtualWorklist = termValue(rule.VirtualWorklistTarget);
    value.SendEmail = toEmail(rule.EMail);
    value.SendProviderEmail = toEmail(rule.SendProviderEmail);
    value.Recipients = (rule.AdditionalEMailRecipients ?? []).map(
      (row): RecipientRowValue => ({
        Recipient: termValue(row.Recipient),
        EmailOption: row.EmailOption === 'Daily' || row.EmailOption === 'MultipleTimes' || row.EmailOption === 'No' ? row.EmailOption : '',
      })
    );
  }
  if (monitor === 'Indicator') {
    // L5357-5360: an indicator rule cannot remove entries and has no additional recipients.
    value.AllowRemove = false;
    value.Recipients = [];
  }
  return value;
};

export interface RulePayloadInput {
  /** The loaded or copied rule (`mSTRule`); `null` for a rule built from scratch. */
  base: SmarTrackRules | null;
  ruleType: EditableRuleType;
  form: RuleFormValue;
  /** Already flattened in `ConditionsGet` order (`flattenConditions`). */
  conditions: SmarTrackRulesQualifyingConditions[];
  /** `mInstructions`, with the secure-comment mask already stripped. */
  instructions: string;
}

/** The table the rule monitors (`UpdateData` L4165-4203 → `TargetTable`). `null` for Monitor = Indicator. */
export const targetTableOf = (form: RuleFormValue): DictTerm | null => {
  switch (form.Monitor) {
    case 'Registrant':
      return { OID: TARGET_TABLE_REGISTRANT };
    case 'Encounter':
      return { OID: TARGET_TABLE_ENCOUNTER };
    case 'Indicator':
      return null;
    default:
      return hasTerm(form.Module) ? { OID: Number(form.Module.OID), Name: form.Module.Name ?? '' } : { OID: 0 };
  }
};

/** Form → `SmarTrackRules` for `POST save` (`UpdateData`). Enums are written as their NAMES. */
export const buildRulePayload = (input: RulePayloadInput): SmarTrackRules => {
  const { form, ruleType } = input;
  const rule: SmarTrackRules = input.base ? (JSON.parse(JSON.stringify(input.base)) as SmarTrackRules) : {};
  const monitor = form.Monitor as MonitorKey;

  if (monitor) {
    rule.MonitorType = MONITOR_TYPE_BY_KEY[monitor];
  }
  if (monitor === 'Indicator' && hasTerm(form.Module)) {
    rule.IndicatorToMonitor = toTerm(form.Module);
  }
  if (monitor === 'Elapsed Time') {
    if (hasTerm(form.Module) && hasTerm(form.ElapsedField)) {
      rule.ElapsedTimeVarToMonitor = toTerm(form.ElapsedField);
    }
    rule.ElapsedTime = form.ElapsedTime ?? '';
  }
  if (monitor !== 'Indicator') {
    rule.TargetTable = targetTableOf(form);
  }
  rule.Active = !!form.Active;
  rule.Code = form.Code ?? '';
  rule.Instructions = input.instructions ?? '';
  rule.Name = form.Description ?? '';
  // D-15: IRIS `Set` rewrites the Note from this member on every save, so it is always sent (PO-8: web app only).
  rule.Note = form.Notes ?? '';
  rule.ReferenceDateVar = toTerm(form.ReferenceDate);
  rule.SampleRate = form.SampleRate ?? '';
  rule.TypeOfRule = ruleType;

  if (ruleType === 'Worklist') {
    rule.EMail = toEmail(form.SendEmail);
    rule.SendProviderEmail = toEmail(form.SendProviderEmail);
    rule.FollowupDays = form.FollowupDays ?? '';
    // L4229-4234: only an explicit After / Before is written; otherwise the loaded value stays.
    if (form.FollowupAttribute === 'After' || form.FollowupAttribute === 'Before') {
      rule.FollowupAttribute = form.FollowupAttribute as SmarTrackFollowupAttribute;
    }
    rule.DefaultFunction = toTerm(form.AccessFunction);
    rule.AssignedToProvider = toTerm(form.ProviderAssignTo);
    rule.Reviewer = toTerm(form.AssignTo);
    rule.WorklistDupsOK = !!form.AppearMoreThanOnce;
    rule.WorklistText = form.Title ?? '';
    rule.RemoveNonQualifiedRules = !!form.AllowRemove;
    rule.AutocompleteWL = !!form.AutoComplete;
    const recipients = (form.Recipients ?? [])
      .filter((row) => hasTerm(row.Recipient))
      .map(
        (row): SmarTrackRulesEMailRecipient => ({
          // L4283-4285: legacy sends the recipient OID only.
          Recipient: { OID: Number(row.Recipient.OID) },
          EmailOption: toEmail(row.EmailOption),
        })
      );
    rule.AdditionalEMailRecipients = recipients.length > 0 ? recipients : null;
  } else if (ruleType === 'Focus') {
    rule.FocusFile = toTerm(form.Focus);
  }

  rule.QualifyingConditions = (input.conditions ?? []).map(
    (cond) => JSON.parse(JSON.stringify(cond)) as SmarTrackRulesQualifyingConditions
  );
  // L4311-4314: always a term, OID 0 when no target is chosen.
  rule.VirtualWorklistTarget = {
    OID: hasTerm(form.VirtualWorklist) ? Number(form.VirtualWorklist.OID) : 0,
    Name: hasTerm(form.VirtualWorklist) ? form.VirtualWorklist.Name ?? '' : '',
  };
  return rule;
};

/**
 * `cboMonitor_SelectedIndexChanged` L2565-2573: picking a different monitor on a loaded rule replaces the
 * working rule with a new one that keeps only its OID and the new monitor type.
 */
export const resetRuleForMonitor = (base: SmarTrackRules | null, monitor: MonitorKey): SmarTrackRules | null => {
  if (!base || base.MonitorType === MONITOR_TYPE_BY_KEY[monitor]) {
    return base;
  }
  return { OID: base.OID ?? 0, MonitorType: MONITOR_TYPE_BY_KEY[monitor] };
};

/** A Copy From result as a new rule's base: `WorklistText` and `Instructions` cleared (L2953-2955). */
export const copyAsNewBase = (copy: SmarTrackRules): SmarTrackRules => ({
  ...(JSON.parse(JSON.stringify(copy ?? {})) as SmarTrackRules),
  WorklistText: '',
  Instructions: '',
});
