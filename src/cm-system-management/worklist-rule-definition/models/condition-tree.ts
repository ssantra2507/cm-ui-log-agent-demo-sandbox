import {
  ConditionLogicalOperator,
  Dictionary,
  SmarTrackRulesQualifyingConditions,
  SmarTrackRulesQualifyingConditionsCondition,
} from 'projects/cm-midas-api';
import { CONDITION_TEXTS } from './worklist-rule-definition.constants';

/*
 * The condition list behind the General tab (legacy `tvwConditions`) and the Customize Logic dialog.
 *
 * Wire shape (`SmarTrackRules.QualifyingConditions`) is FLAT: a group is a condition with `GroupName`, its
 * members follow it carrying `ContainedBy = <GroupName>`, and every entry's `LogicalOperator` is the operator
 * that joins it to the NEXT entry on the same level (`LoadConditions` L4797-4811 renders the operator node
 * after each condition from the previous condition's operator). The editor works on a nested copy and
 * flattens it back in legacy `ConditionsGet` order (L3910-3986): top-level entries in order, each group header
 * immediately followed by its members.
 *
 * The server objects are kept whole inside each node (`cond`), so members the editor never shows
 * (`SetItems`, `DictLookupID`, `IsLikeCachePM`, `Condition`, …) round-trip untouched.
 */

export type LogicOperator = Extract<ConditionLogicalOperator, 'And' | 'Or'>;
export type LogicMode = Extract<ConditionLogicalOperator, 'And' | 'Or' | 'Custom'>;

export interface ConditionNode {
  /** Client-side identity for `@for` tracking and selection; never sent. */
  key: string;
  cond: SmarTrackRulesQualifyingConditions;
  /** Members of a group (`cond.GroupName` set); always `[]` for a plain condition. */
  children: ConditionNode[];
}

let nodeSequence = 0;
const nextKey = (): string => `c${++nodeSequence}`;

const cloneCondition = (cond: SmarTrackRulesQualifyingConditions): SmarTrackRulesQualifyingConditions =>
  JSON.parse(JSON.stringify(cond ?? {})) as SmarTrackRulesQualifyingConditions;

export const isGroupCondition = (cond: SmarTrackRulesQualifyingConditions | null | undefined): boolean =>
  !!cond?.GroupName;

export const isGroupNode = (node: ConditionNode | null | undefined): boolean => isGroupCondition(node?.cond);

export const newConditionNode = (cond: SmarTrackRulesQualifyingConditions): ConditionNode => ({
  key: nextKey(),
  cond: cloneCondition(cond),
  children: [],
});

export const cloneNodes = (nodes: ConditionNode[]): ConditionNode[] =>
  (nodes ?? []).map((node) => ({
    key: node.key,
    cond: cloneCondition(node.cond),
    children: cloneNodes(node.children),
  }));

/**
 * Flat wire list → nested editor list (`LoadConditions`).
 *
 * One deliberate difference from legacy: a member whose `ContainedBy` names a group that is not in the list
 * would be silently dropped by legacy (`htGroupNodes(...)` is Nothing, L4836) and so lost on the next save.
 * Here it is kept as a top-level condition with `ContainedBy` cleared, so a damaged record still round-trips
 * every condition (executor decision).
 */
export const nestConditions = (flat: SmarTrackRulesQualifyingConditions[] | null | undefined): ConditionNode[] => {
  const result: ConditionNode[] = [];
  const groups = new Map<string, ConditionNode>();
  (flat ?? []).forEach((raw) => {
    const node = newConditionNode(raw);
    if (isGroupCondition(node.cond)) {
      groups.set(node.cond.GroupName, node);
      result.push(node);
      return;
    }
    const owner = node.cond.ContainedBy ? groups.get(node.cond.ContainedBy) : undefined;
    if (owner) {
      owner.children.push(node);
      return;
    }
    if (node.cond.ContainedBy) {
      node.cond.ContainedBy = '';
    }
    result.push(node);
  });
  return result;
};

/** Nested editor list → flat wire list, in legacy `ConditionsGet` order (deep copies). */
export const flattenConditions = (nodes: ConditionNode[] | null | undefined): SmarTrackRulesQualifyingConditions[] => {
  const result: SmarTrackRulesQualifyingConditions[] = [];
  (nodes ?? []).forEach((node) => {
    result.push(cloneCondition(node.cond));
    if (isGroupNode(node)) {
      node.children.forEach((child) => {
        const copy = cloneCondition(child.cond);
        copy.ContainedBy = node.cond.GroupName;
        result.push(copy);
      });
    }
  });
  return result;
};

/** Every wire entry (groups, members and plain conditions) — legacy `ConditionsGet().Length`. */
export const conditionEntryCount = (nodes: ConditionNode[] | null | undefined): number =>
  (nodes ?? []).reduce((count, node) => count + 1 + node.children.length, 0);

/**
 * Which radio the Condition Logic group shows (`LoadConditions` + `LoadRule` L5297-5305): Custom when any
 * entry is a group or carries NOT, otherwise the operator of the last top-level entry; AND with no conditions.
 */
export const deriveLogicMode = (nodes: ConditionNode[] | null | undefined): LogicMode => {
  const list = nodes ?? [];
  const anyCustom = list.some(
    (node) => isGroupNode(node) || !!node.cond.NotCondition || node.children.some((child) => !!child.cond.NotCondition)
  );
  if (anyCustom) {
    return 'Custom';
  }
  const last = list[list.length - 1];
  return last?.cond.LogicalOperator === 'Or' ? 'Or' : 'And';
};

/** The operator shown between entry `index` and the next one on the same level. */
export const operatorText = (cond: SmarTrackRulesQualifyingConditions | null | undefined): LogicOperator =>
  cond?.LogicalOperator === 'Or' ? 'Or' : 'And';

/**
 * Legacy `RemoveGroups` (L3987-4076) followed by the operator reset in `JoinRadioButtons_CheckChanged`:
 * every group is dissolved in place (its members move to the top level, lose `ContainedBy` and NOT), every
 * remaining NOT is cleared, and every operator becomes `op`.
 */
export const removeCustomLogic = (nodes: ConditionNode[], op: LogicOperator): ConditionNode[] => {
  const result: ConditionNode[] = [];
  cloneNodes(nodes).forEach((node) => {
    if (isGroupNode(node)) {
      node.children.forEach((child) => {
        child.cond.ContainedBy = '';
        child.cond.NotCondition = false;
        result.push({ ...child, children: [] });
      });
      return;
    }
    node.cond.NotCondition = false;
    result.push(node);
  });
  result.forEach((node) => (node.cond.LogicalOperator = op));
  return result;
};

/** The operator a newly added condition gets (`dicField_Validated` L3095-3106). */
export const operatorForNewCondition = (nodes: ConditionNode[], mode: LogicMode): LogicOperator => {
  if (mode === 'Or') {
    return 'Or';
  }
  if (mode === 'Custom') {
    return operatorText(nodes[nodes.length - 1]?.cond);
  }
  return 'And';
};

// ---------------------------------------------------------------------------------------------------------
// Value editors
// ---------------------------------------------------------------------------------------------------------

/** How the values of a condition are edited (`SelectCondition` L3184-3252). */
export type ConditionEditorKind = 'elapsed' | 'dictionary' | 'date' | 'set' | 'text';

export const conditionEditorKind = (cond: SmarTrackRulesQualifyingConditions | null | undefined): ConditionEditorKind => {
  if (cond?.ElapsedCombo) {
    return 'elapsed';
  }
  switch (cond?.ConditionType) {
    case 'Dictionary':
      return 'dictionary';
    case 'Date':
      return 'date';
    case 'SetOfCodes':
      return (cond.SetItems?.length ?? 0) > 0 ? 'set' : 'text';
    default:
      return 'text';
  }
};

/** Is Like conditions show only Has Value (`SelectCondition` L3323-3330). */
export const isLikeCondition = (cond: SmarTrackRulesQualifyingConditions | null | undefined): boolean =>
  !!cond?.IsLike || cond?.ConditionType === 'IsLike';

/** Types whose typed value is checked by `condition/validate` (`GrdBeforeColUpdate` L2895-2903). */
export const needsServerValidation = (cond: SmarTrackRulesQualifyingConditions | null | undefined): boolean =>
  cond?.ConditionType === 'Range' || cond?.ConditionType === 'FreeText' || cond?.ConditionType === 'IsLike';

/** One editable row of the values grid (`grdValues` / `grdElapCombo`). */
export interface ValueRow {
  text: string;
  oid: number;
  op: string;
  days: string;
  hours: string;
}

export const emptyValueRow = (): ValueRow => ({ text: '', oid: 0, op: '', days: '', hours: '' });

/** VB `Format(Val(x), "##.##")` for the Hours cell. */
const formatHours = (hours: string | null | undefined): string => {
  const value = parseFloat(hours ?? '');
  if (!(value > 0)) {
    return '';
  }
  return `${Math.round(value * 100) / 100}`;
};

/** VB `CType(Val(s), Integer)` — Val reads the leading number, CType rounds half to even. */
export const vbInteger = (text: string | null | undefined): number => {
  const match = /^\s*[-+]?(\d+\.?\d*|\.\d+)/.exec(text ?? '');
  const value = match ? parseFloat(match[0]) : 0;
  const floor = Math.floor(value);
  const diff = value - floor;
  if (diff > 0.5) {
    return floor + 1;
  }
  if (diff < 0.5) {
    return floor;
  }
  return floor % 2 === 0 ? floor : floor + 1;
};

/** Saved values → grid rows (`SelectCondition` L3196-3306). */
export const rowsFromCondition = (cond: SmarTrackRulesQualifyingConditions | null | undefined): ValueRow[] => {
  if (!cond || cond.CheckIfDataMissing) {
    return [];
  }
  const values = cond.ConditionValues ?? [];
  if (cond.ElapsedCombo) {
    return values
      .filter((val) => !!val && (!!val.ElapsedComboAttribute || (val.ElapsedComboDays ?? 0) > 0 || !!formatHours(val.ElapsedComboHours)))
      .map((val) => ({
        ...emptyValueRow(),
        op: val.ElapsedComboAttribute ?? '',
        days: `${val.ElapsedComboDays ?? 0}`,
        hours: formatHours(val.ElapsedComboHours),
      }));
  }
  const strip = cond.ConditionType === 'FreeText' || cond.ConditionType === 'Range' || cond.ConditionType === 'SetOfCodes';
  return values
    .filter((val) => !!val && (!!val.Value || val.IsLikeValue !== undefined && val.IsLikeValue !== null))
    .map((val) => {
      let text = val.Value ? val.Value.Name ?? '' : val.IsLikeValue ?? '';
      const oid = val.Value ? Number(val.Value.OID) || 0 : 0;
      if (strip) {
        text = text.replace(/=/g, '');
        if (cond.ConditionType === 'SetOfCodes') {
          const item = (cond.SetItems ?? []).find((set) => set.InternalValue === text);
          text = item ? item.ExternalValue ?? text : text;
        }
      }
      return { ...emptyValueRow(), text, oid };
    });
};

const isBlankRow = (row: ValueRow, elapsed: boolean): boolean =>
  elapsed ? !row.op && !row.days && !row.hours : !(row.text ?? '').trim() && !(row.oid > 0);

/** Grid rows → `ConditionValues` (`UpdateConditionValues` L4547-4753). Blank rows are skipped. */
export const conditionValuesFromRows = (
  cond: SmarTrackRulesQualifyingConditions,
  rows: ValueRow[]
): SmarTrackRulesQualifyingConditionsCondition[] => {
  if (!cond || cond.CheckIfDataMissing) {
    return [];
  }
  const elapsed = !!cond.ElapsedCombo;
  return (rows ?? [])
    .filter((row) => !isBlankRow(row, elapsed))
    .map((row): SmarTrackRulesQualifyingConditionsCondition => {
      if (elapsed) {
        const value: SmarTrackRulesQualifyingConditionsCondition = {
          ElapsedComboAttribute: row.op ?? '',
          ElapsedComboDays: row.days ? vbInteger(row.days) : 0,
        };
        if (row.hours) {
          value.ElapsedComboHours = row.hours;
        }
        return value;
      }
      const text = row.text ?? '';
      let name: string;
      switch (cond.ConditionType) {
        case 'FreeText':
        case 'IsLike':
          name = cond.IsLike || text.startsWith('=') || text.startsWith('[') ? text : `=${text}`;
          break;
        case 'Range':
          name =
            text.startsWith('<') || text.startsWith('>') || text.startsWith('=') || text.indexOf('-') > -1
              ? text
              : `=${text}`;
          break;
        case 'SetOfCodes': {
          const bare = text.replace(/=/g, '');
          const item = (cond.SetItems ?? []).find((set) => set.ExternalValue === bare);
          name = item ? `=${item.InternalValue ?? ''}` : '';
          break;
        }
        default:
          name = text;
      }
      if (cond.IsLike) {
        return { IsLikeValue: name };
      }
      return { Value: { OID: row.oid || 0, Name: name } };
    });
};

/** VB `Val(x) > 0` for the Hours member. */
const hoursValue = (hours: string | null | undefined): number => parseFloat(hours ?? '') || 0;

const elapsedText = (val: SmarTrackRulesQualifyingConditionsCondition): string => {
  let text = val.ElapsedComboAttribute ?? '';
  const days = val.ElapsedComboDays ?? 0;
  if (days > 0) {
    text += `${days} days`;
    if (hoursValue(val.ElapsedComboHours) > 0) {
      text += `,${val.ElapsedComboHours} hours`;
    }
  } else if (hoursValue(val.ElapsedComboHours) > 0) {
    text += `${val.ElapsedComboHours} hours`;
  }
  return text;
};

/**
 * The child lines legacy draws under a condition (`LoadConditions` L4856-4982), with the leading padding
 * trimmed: `Has Value: x` / `Or: y`, `Does Not Have Value: x` / `Nor: y`, the Contains variants for
 * `[`-prefixed free text, or `Is Not Entered`.
 */
export const conditionValueLines = (cond: SmarTrackRulesQualifyingConditions | null | undefined): string[] => {
  if (!cond || isGroupCondition(cond)) {
    return [];
  }
  const values = (cond.ConditionValues ?? []).filter(
    (val) => !!val && (cond.ElapsedCombo || !!val.Value || (val.IsLikeValue !== undefined && val.IsLikeValue !== null))
  );
  if (values.length === 0) {
    return cond.CheckIfDataMissing ? [CONDITION_TEXTS.isNotEntered] : [];
  }
  const unless = !!cond.UnlessCondition;
  const hasContains =
    cond.ConditionType === 'FreeText' && values.some((val) => (val.Value?.Name ?? '').startsWith('['));
  // Legacy pads the Contains / Or Has Value variants differently depending on whether the first value was a
  // Contains (bStartsWithContains); with the padding trimmed the texts are identical, so it is not tracked.
  return values.map((val, index) => {
    const lead =
      index === 0
        ? unless
          ? CONDITION_TEXTS.notHasValue
          : CONDITION_TEXTS.hasValue
        : unless
        ? CONDITION_TEXTS.notHasValueNor
        : CONDITION_TEXTS.hasValueOr;
    if (cond.ElapsedCombo) {
      return `${lead} ${elapsedText(val)}`;
    }
    let text = val.Value ? val.Value.Name ?? '' : val.IsLikeValue ?? '';
    switch (cond.ConditionType) {
      case 'Range':
        return `${lead} ${text.replace(/=/g, '')}`;
      case 'FreeText': {
        text = text.replace(/=/g, '');
        if (!hasContains) {
          return `${lead} ${text}`;
        }
        if (text.startsWith('[')) {
          text = text.replace(/\[/g, '');
          if (index === 0) {
            return `${unless ? CONDITION_TEXTS.notContains : CONDITION_TEXTS.contains} ${text}`;
          }
          return `${unless ? CONDITION_TEXTS.norContains : CONDITION_TEXTS.orContains} ${text}`;
        }
        if (index > 0) {
          return `${unless ? CONDITION_TEXTS.norHasValue : CONDITION_TEXTS.orHasValue} ${text}`;
        }
        return `${lead} ${text}`;
      }
      case 'SetOfCodes': {
        const bare = text.replace(/=/g, '');
        const item = (cond.SetItems ?? []).find((set) => set.InternalValue === bare);
        return `${lead} ${item?.ExternalValue ?? ''}`.trimEnd();
      }
      default:
        return `${lead} ${text}`;
    }
  });
};

/** The caption of a condition or group row (`NOT ` prefix, L4815-4865). */
export const conditionCaption = (cond: SmarTrackRulesQualifyingConditions | null | undefined): string => {
  if (!cond) {
    return '';
  }
  const name = isGroupCondition(cond) ? cond.GroupName : cond.Variable?.Name ?? '';
  return `${cond.NotCondition ? CONDITION_TEXTS.notPrefix : ''}${name}`;
};

/**
 * `MidasObj.Server.DictionaryValueToEnum(qcond.ConditionDictionary)` (L3222): the dictionary number → the
 * generated `Dictionary` member whose name ends in `_<number>`. `null` when the number is unknown.
 */
export const dictionaryForCondition = (cond: SmarTrackRulesQualifyingConditions | null | undefined): Dictionary | null => {
  const dictionaryNumber = Number(cond?.ConditionDictionary);
  if (!(dictionaryNumber > 0)) {
    return null;
  }
  const suffix = `_${dictionaryNumber}`;
  const match = (Object.values(Dictionary) as string[]).find((value) => value.endsWith(suffix));
  return (match as Dictionary) ?? null;
};
