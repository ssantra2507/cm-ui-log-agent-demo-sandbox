import {
  DictTerm,
  SmarTrackEmail,
  SmarTrackFollowupAttribute,
  SmarTrackMonitorType,
  SmarTrackRuleType,
  SmarTrackRulesQualifyingConditions,
  SmarTrackRulesQualifyingConditionsCondition,
} from 'projects/cm-midas-api';

/**
 * Display helpers for the read-only Rule-details modal. Values render from the **legacy enums**, not the
 * prototype's mock values (T0.18; D-48, D-49): Send E-mail is `No` / `Daily` / `Each Occurrence`
 * (`cboSendEMail` items, `WorklistRuleDefn.vb:1833`), Follow-up Attribute is `After` / `Before`, and the
 * condition verbs are the legacy tree texts (`Has Value`, `Does Not Have Value`, `Contains`, `Is Not
 * Entered`). The condition rules mirror `IndicatordetailsComponent.getConditionLabel/
 * getConditionDisplayValue` (cm-core) — extracted as pure functions here rather than imported, because
 * that component is not a pure helper and cm-core is not changed by this task.
 */

export const EMPTY_VALUE = '—';

export const ruleTypeLabel = (type: SmarTrackRuleType | undefined): string => {
  switch (type) {
    case 'Worklist':
      return 'Worklist';
    case 'Focus':
      return 'Focus';
    case 'PatientTrackingList':
      return 'Patient Tracking List';
    case 'Count':
      return 'Count';
    case 'Rate':
      return 'Rate';
    case 'Sum':
      return 'Sum';
    case 'DaysAtRisk':
      return 'Days at Risk';
    case 'ManualIndicator':
      return 'Manual Indicator';
    default:
      return EMPTY_VALUE;
  }
};

/** Legacy `cboMonitor` items (`WorklistRuleDefn.vb:967`). */
export const monitorLabel = (type: SmarTrackMonitorType | undefined): string => {
  switch (type) {
    case 'MonitorRegistrants':
      return 'Registrant';
    case 'MonitorEncounters':
      return 'Encounter';
    case 'MonitorModule':
      return 'Module';
    case 'MonitorMultiple':
      return 'Multiples';
    case 'MonitorIndicator':
      return 'Indicator';
    case 'MonitorElapsedTime':
      return 'Elapsed Time';
    default:
      return EMPTY_VALUE;
  }
};

/** Legacy runtime caption of `dicModule` per Monitor (`Multiple:` / `Module:` / `Indicator:`). */
export const monitorTargetLabel = (type: SmarTrackMonitorType | undefined): string => {
  switch (type) {
    case 'MonitorMultiple':
      return 'Multiple';
    case 'MonitorIndicator':
      return 'Indicator';
    case 'MonitorModule':
    case 'MonitorElapsedTime':
      return 'Module';
    default:
      return '';
  }
};

export const emailLabel = (email: SmarTrackEmail | undefined): string => {
  switch (email) {
    case 'No':
      return 'No';
    case 'Daily':
      return 'Daily';
    case 'MultipleTimes':
      return 'Each Occurrence';
    default:
      return EMPTY_VALUE;
  }
};

export const followupAttributeLabel = (attribute: SmarTrackFollowupAttribute | undefined): string =>
  attribute === 'After' || attribute === 'Before' ? attribute : EMPTY_VALUE;

/** One rendered condition row. */
export interface ConditionDisplay {
  /** `WHEN` for the first condition, then `AND` / `OR`. */
  operator: string;
  /** The custom-logic group the condition belongs to, `''` for none. */
  group: string;
  field: string;
  verb: string;
  /** Joins the values: `or` (has value) / `nor` (does not have value). */
  joiner: string;
  values: string[];
}

const conditionVerb = (cond: SmarTrackRulesQualifyingConditions, first: SmarTrackRulesQualifyingConditionsCondition | undefined): string => {
  if (cond.CheckIfDataMissing) {
    return 'Is Not Entered';
  }
  if (cond.ConditionType === 'FreeText' && first?.Value?.Name?.startsWith('[')) {
    return cond.UnlessCondition ? 'Does Not Contain' : 'Contains';
  }
  if (cond.UnlessCondition || cond.NotCondition) {
    return 'Does Not Have Value';
  }
  if (cond.IsLike || cond.ConditionType === 'IsLike') {
    return 'Is Like';
  }
  return 'Has Value';
};

const elapsedComboValue = (val: SmarTrackRulesQualifyingConditionsCondition): string => {
  let result = (val.ElapsedComboAttribute || '').trim();
  if (result) {
    result += ' ';
  }
  const days = val.ElapsedComboDays ?? 0;
  const hours = parseFloat(val.ElapsedComboHours || '0');
  if (days > 0) {
    result += `${days} days`;
    if (hours > 0) {
      result += `, ${hours} hours`;
    }
  } else if (hours > 0) {
    result += `${hours} hours`;
  }
  return result || EMPTY_VALUE;
};

export const conditionValue = (
  cond: SmarTrackRulesQualifyingConditions,
  val: SmarTrackRulesQualifyingConditionsCondition
): string => {
  if (cond.ElapsedCombo) {
    return elapsedComboValue(val);
  }
  if (cond.IsLike || cond.ConditionType === 'IsLike') {
    return val.IsLikeValue || EMPTY_VALUE;
  }
  if (cond.ConditionType === 'SetOfCodes' && cond.SetItems?.length) {
    const internal = (val.Value?.Name || '').replace(/^=/, '');
    const match = cond.SetItems.find((s) => s.InternalValue === internal);
    return match?.ExternalValue || internal || EMPTY_VALUE;
  }
  const cleaned = (val.Value?.Name || '').replace(/^=/, '').replace(/^\[/, '').replace(/\]$/, '');
  return cleaned || EMPTY_VALUE;
};

/** Flattens the qualifying conditions into display rows, in server order (legacy `LoadConditions`). */
export const conditionRows = (conditions: SmarTrackRulesQualifyingConditions[] | undefined): ConditionDisplay[] =>
  (conditions ?? [])
    .filter((cond) => !!cond?.Variable)
    .map((cond, index) => {
      const values = cond.CheckIfDataMissing ? [] : (cond.ConditionValues ?? []).map((v) => conditionValue(cond, v));
      const negative = cond.UnlessCondition || cond.NotCondition;
      return {
        operator: index === 0 ? 'WHEN' : cond.LogicalOperator === 'Or' ? 'OR' : 'AND',
        group: cond.ContainedBy ?? '',
        field: cond.Variable?.Name ?? EMPTY_VALUE,
        verb: conditionVerb(cond, cond.ConditionValues?.[0]),
        joiner: negative ? 'nor' : 'or',
        values,
      };
    });

/** One rendered Numerator/Denominator row (Rate indicators only). */
export interface NumeratorDenominatorRow {
  /** The `+`/`-` combining operator shown on every row after the first; `''` for the primary term —
   * matches legacy's `grdNumerator`/`grdDenominator` column 0 (`IndicatorRuleDefn.vb`, `ColumnProperties`
   * "+-" column), which is blank on row 1 and carries the sign on every "other var" row after it. */
  operator: string;
  name: string;
}

/**
 * Builds the unified Numerator/Denominator row list: the primary term (no operator) followed by each
 * "other var" with its own `+`/`-` operator. Shown only for `TypeOfRule = Rate` — legacy makes
 * `grdNumerator`/`grdDenominator` visible only in that branch of the type switch and retitles the form
 * "Indicator Definition - Rate" (`IndicatorRuleDefn.vb:4558-4578`); every other type never has these
 * fields populated. A term-less "other var" row (picked in the grid but never completed) is skipped.
 */
export const numeratorDenominatorRows = (
  primary: DictTerm | undefined,
  otherVars: Array<{ term: DictTerm | undefined; operator: string | undefined }> | undefined
): NumeratorDenominatorRow[] => {
  const rows: NumeratorDenominatorRow[] = [];
  if (primary?.Name) {
    rows.push({ operator: '', name: primary.Name });
  }
  for (const v of otherVars ?? []) {
    if (v.term?.Name) {
      rows.push({ operator: v.operator ?? '', name: v.term.Name });
    }
  }
  return rows;
};
