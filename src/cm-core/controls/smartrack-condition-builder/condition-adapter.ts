import {
  ConditionLogicalOperator,
  DictTerm,
  SmarTrackRulesQualifyingConditions,
  SmarTrackRulesQualifyingConditionsCondition,
  SmarTrackVariableType,
} from 'projects/cm-midas-api';

/**
 * The SmarTrack condition save/load contract, as pure functions (no Angular), so it can be unit-tested and
 * shared by Indicator Definition (15.10) and Worklist Rule Definition (14.4).
 *
 * The wire shape is legacy's flat `QualifyingConditions[]` (`IndicatorRuleDefn.vb` / `CustomizeLogic.vb`
 * `ConditionsGet`): a group is a pseudo-row with `GroupName` and no `Variable`, followed by its members,
 * which carry `ContainedBy = <GroupName>`. One nesting level. Each row's `LogicalOperator` is its level's
 * operator (legacy `OperatorSet` writes one connective onto every sibling). `Custom` is never stored: it is
 * inferred on load when any group or any `NotCondition` exists.
 *
 * Value encoding is ported byte-for-byte from `UpdateConditionValues` (`IndicatorRuleDefn.vb:3810-3870`) and
 * its display reverse (`:4100-4137`).
 */

/** Has Value / Does Not Have Value (`UnlessCondition`) / Is Not Entered (`CheckIfDataMissing`). */
export type StValueMode = 'has' | 'not' | 'missing';

/** The Logic radio: AND / OR / Custom. */
export type StLogicMode = 'And' | 'Or' | 'Custom';

/** One row of the values grid (or the elapsed grid) as the UI edits it. */
export interface StValueEntry {
  /** FreeText / Range / IsLike text, or the `ExternalValue` for a SetOfCodes. */
  text: string;
  /** Dictionary value. */
  term: DictTerm | null;
  /** Elapsed grid: `<`, `>` or `=`. */
  attr: string;
  /** Elapsed grid: integer days, as typed. */
  days: string;
  /** Elapsed grid: hours (`##.##`), as typed. */
  hours: string;
}

/** An elapsed entry typed into a condition's draft row but not yet added to its table; kept for a pill restore, never saved. */
export interface StElapsedDraft {
  /** The condition's field OID, so a stale draft is never applied to a different condition. */
  oid: number;
  entry: StValueEntry;
  /** The draft row's touched / dirty fields, so their inline errors come back with the pill. */
  touched?: string[];
}

export interface StLeafData {
  kind: 'condition';
  /** The server's row (from `ConditionNew` or a load); carries `Variable`, `ConditionType`, `SetItems`, ... */
  row: SmarTrackRulesQualifyingConditions;
  not: boolean;
  mode: StValueMode;
  values: StValueEntry[];
}

export interface StGroupData {
  kind: 'group';
  name: string;
  not: boolean;
  operator: string;
  members: StLeafData[];
}

export type StItemData = StLeafData | StGroupData;

export interface StTreeData {
  mode: StLogicMode;
  /** Root operator (`And` / `Or`). Under Custom it is the root level's connective. */
  operator: string;
  items: StItemData[];
}

export type StSummaryOperator = 'And' | 'Or';

export interface StSummaryCondition {
  not: boolean;
  field: string;
  verb: string;
  values: string[];
  joiner: 'or' | 'nor';
  expectsValues: boolean;
}

export type StSummaryItem =
  | { kind: 'condition'; index: number; condition: StSummaryCondition }
  | {
      kind: 'group';
      index: number;
      name: string;
      not: boolean;
      operator: StSummaryOperator;
      members: StSummaryCondition[];
    };

export interface StSummary {
  operator: StSummaryOperator;
  items: StSummaryItem[];
}

export const ST_AND = ConditionLogicalOperator.And as string;
export const ST_OR = ConditionLogicalOperator.Or as string;

/** Group-name characters legacy rejects (`CustomizeLogic.vb:954`). */
export const ST_GROUP_NAME_INVALID_CHARS = ['@', '.', ',', '!'];

export const emptyValueEntry = (): StValueEntry => ({ text: '', term: null, attr: '=', days: '', hours: '' });

const normalizeOperator = (op: string | undefined | null): string => (op === ST_OR ? ST_OR : ST_AND);

const hasVariable = (row: SmarTrackRulesQualifyingConditions): boolean => !!row?.Variable && (row.Variable.OID ?? 0) > 0;

/** A group pseudo-row: `GroupName` set and no `Variable`. */
export const isGroupRow = (row: SmarTrackRulesQualifyingConditions): boolean =>
  !!row?.GroupName && !hasVariable(row);

/** A Date (and CombinedDateTime) condition takes a date value, entered through a date picker (legacy `ColStyle.Date`). */
export const isDateLike = (row: SmarTrackRulesQualifyingConditions): boolean =>
  row?.ConditionType === SmarTrackVariableType.Date || row?.ConditionType === SmarTrackVariableType.CombinedDateTime;

/** Legacy sets `IsLike` on load when the type is IsLike (`:4160`); either flag means IsLike handling. */
export const isLikeRow = (row: SmarTrackRulesQualifyingConditions): boolean =>
  !!row?.IsLike || row?.ConditionType === SmarTrackVariableType.IsLike;

/** D-21: a checkbox field arrives as SetOfCodes whose InternalValues are exactly {Y, N}. */
export const isCheckboxSet = (row: SmarTrackRulesQualifyingConditions): boolean => {
  if (row?.ConditionType !== SmarTrackVariableType.SetOfCodes) {
    return false;
  }
  const internals = new Set((row.SetItems ?? []).map((s) => `${s?.InternalValue ?? ''}`));
  return internals.size === 2 && internals.has('Y') && internals.has('N');
};

export const modeOfRow = (row: SmarTrackRulesQualifyingConditions): StValueMode => {
  if (row?.CheckIfDataMissing) {
    return 'missing';
  }
  return row?.UnlessCondition ? 'not' : 'has';
};

/** Display reverse of the encoding (`:4100-4137`): strip `=`, map Internal → External for a set. */
export const decodeValues = (row: SmarTrackRulesQualifyingConditions): StValueEntry[] => {
  const values = row?.ConditionValues ?? [];
  if (row?.CheckIfDataMissing) {
    return [];
  }
  if (row?.ElapsedCombo) {
    return values.map((v) => ({
      ...emptyValueEntry(),
      attr: v?.ElapsedComboAttribute ?? '',
      days: v?.ElapsedComboDays === null || v?.ElapsedComboDays === undefined ? '' : `${v.ElapsedComboDays}`,
      hours: v?.ElapsedComboHours ?? '',
    }));
  }
  const out: StValueEntry[] = [];
  values.forEach((v) => {
    if (!v || (!v.Value && (v.IsLikeValue === null || v.IsLikeValue === undefined))) {
      return;
    }
    let text = v.Value ? (v.Value.Name ?? '') : (v.IsLikeValue ?? '');
    const entry = emptyValueEntry();
    switch (row.ConditionType) {
      case SmarTrackVariableType.FreeText:
      case SmarTrackVariableType.Range:
      case SmarTrackVariableType.SetOfCodes:
        text = text.split('=').join('');
        if (row.ConditionType === SmarTrackVariableType.SetOfCodes) {
          const match = (row.SetItems ?? []).find((s) => s.InternalValue === text);
          text = match ? (match.ExternalValue ?? text) : text;
        }
        entry.text = text;
        break;
      case SmarTrackVariableType.Dictionary:
        entry.term = v.Value ? { OID: v.Value.OID ?? 0, Code: v.Value.Code ?? '', Name: v.Value.Name ?? '' } : null;
        entry.text = text;
        break;
      default:
        entry.text = text;
        break;
    }
    out.push(entry);
  });
  return out;
};

export const isEmptyEntry = (row: SmarTrackRulesQualifyingConditions, e: StValueEntry): boolean => {
  if (row?.ElapsedCombo) {
    // The operator defaults to `=`, so an untouched row is told apart by its empty Days and Hours
    return !`${e?.days ?? ''}`.trim() && !`${e?.hours ?? ''}`.trim();
  }
  if (row?.ConditionType === SmarTrackVariableType.Dictionary) {
    return !e?.term || !((e.term.OID ?? 0) > 0);
  }
  return !`${e?.text ?? ''}`.trim();
};

/** `UpdateConditionValues` (`:3810-3870`), byte-for-byte. Empty rows are skipped, as legacy skips them. */
export const encodeValues = (
  row: SmarTrackRulesQualifyingConditions,
  mode: StValueMode,
  values: StValueEntry[]
): SmarTrackRulesQualifyingConditionsCondition[] => {
  if (mode === 'missing') {
    return [];
  }
  const like = isLikeRow(row);
  return (values ?? [])
    .filter((e) => !isEmptyEntry(row, e))
    .map((e) => {
      const out: SmarTrackRulesQualifyingConditionsCondition = {};
      if (row.ElapsedCombo) {
        out.ElapsedComboAttribute = e.attr ?? '';
        if (`${e.days ?? ''}` !== '') {
          // VB `CType(Val(sVal), Integer)`: leading numeric part, banker's rounding.
          out.ElapsedComboDays = Math.round(parseFloat(`${e.days}`) || 0);
        }
        if (`${e.hours ?? ''}` !== '') {
          out.ElapsedComboHours = `${e.hours}`;
        }
        return out;
      }
      const dic: DictTerm = { Name: '', OID: 0 };
      switch (row.ConditionType) {
        case SmarTrackVariableType.FreeText:
        case SmarTrackVariableType.Range:
        case SmarTrackVariableType.IsLike: {
          const v = `${e.text ?? ''}`;
          if (row.ConditionType !== SmarTrackVariableType.Range) {
            dic.Name = like || v.startsWith('=') || v.startsWith('[') ? v : `=${v}`;
          } else {
            dic.Name = v.startsWith('<') || v.startsWith('>') || v.startsWith('=') || v.indexOf('-') > -1 ? v : `=${v}`;
          }
          break;
        }
        case SmarTrackVariableType.SetOfCodes: {
          const v = `${e.text ?? ''}`.split('=').join('');
          const match = (row.SetItems ?? []).find((s) => s.ExternalValue === v);
          if (match) {
            dic.Name = `=${match.InternalValue}`;
          }
          break;
        }
        case SmarTrackVariableType.Dictionary:
          dic.Name = e.term?.Name ?? '';
          dic.OID = e.term?.OID ?? 0;
          // Kept so the values table's Code column survives a pill restore, which rebuilds the condition from this payload.
          if (e.term?.Code) {
            dic.Code = e.term.Code;
          }
          break;
        default:
          dic.Name = `${e.text ?? ''}`;
          break;
      }
      if (like) {
        out.IsLikeValue = dic.Name;
      } else {
        out.Value = dic;
      }
      return out;
    });
};

/** Load: flat list → tree. Rows whose `ContainedBy` names no earlier group stay at the root. */
export const fromFlat = (list: SmarTrackRulesQualifyingConditions[]): StTreeData => {
  const items: StItemData[] = [];
  const groups = new Map<string, StGroupData>();
  let custom = false;
  (list ?? []).forEach((row) => {
    if (!row) {
      return;
    }
    if (row.NotCondition) {
      custom = true;
    }
    if (isGroupRow(row)) {
      custom = true;
      const g: StGroupData = {
        kind: 'group',
        name: row.GroupName,
        not: !!row.NotCondition,
        operator: ST_AND,
        members: [],
      };
      groups.set(row.GroupName, g);
      // The group row's own LogicalOperator is its root-level connective; read below.
      (g as StGroupData & { rootOp?: string }).rootOp = normalizeOperator(row.LogicalOperator);
      items.push(g);
      return;
    }
    const leaf: StLeafData = {
      kind: 'condition',
      row: { ...row, IsLike: isLikeRow(row) },
      not: !!row.NotCondition,
      mode: modeOfRow(row),
      values: decodeValues(row),
    };
    const owner = row.ContainedBy ? groups.get(row.ContainedBy) : undefined;
    if (owner) {
      if (owner.members.length === 0) {
        owner.operator = normalizeOperator(row.LogicalOperator);
      }
      owner.members.push(leaf);
    } else {
      items.push(leaf);
    }
  });
  const first = items[0] as (StItemData & { rootOp?: string }) | undefined;
  let operator = ST_AND;
  if (first) {
    operator = first.kind === 'group' ? (first.rootOp ?? ST_AND) : normalizeOperator(first.row.LogicalOperator);
  }
  items.forEach((i) => delete (i as { rootOp?: string }).rootOp);
  return { mode: custom ? 'Custom' : (operator as StLogicMode), operator, items };
};

const leafToRow = (
  leaf: StLeafData,
  operator: string,
  containedBy: string,
  allowNot: boolean
): SmarTrackRulesQualifyingConditions => ({
  ...leaf.row,
  LogicalOperator: operator as ConditionLogicalOperator,
  GroupName: '',
  ContainedBy: containedBy,
  NotCondition: allowNot ? !!leaf.not : false,
  CheckIfDataMissing: leaf.mode === 'missing',
  UnlessCondition: leaf.mode === 'not' && !isLikeRow(leaf.row),
  ConditionValues: encodeValues(leaf.row, leaf.mode, leaf.values),
});

/**
 * Save: tree → flat list (legacy `ConditionsGet` order). Under AND/OR the tree is flattened like
 * `RemoveGroups` (members join the root, NOT cleared) and the radio's operator goes on every row. Never
 * sends `ConditionLogicalOperator.Custom`.
 */
export const toFlat = (tree: StTreeData): SmarTrackRulesQualifyingConditions[] => {
  const custom = tree?.mode === 'Custom';
  const rootOp = normalizeOperator(custom ? tree?.operator : tree?.mode);
  const out: SmarTrackRulesQualifyingConditions[] = [];
  (tree?.items ?? []).forEach((item) => {
    if (item.kind === 'condition') {
      out.push(leafToRow(item, rootOp, '', custom));
      return;
    }
    if (!custom) {
      item.members.forEach((m) => out.push(leafToRow(m, rootOp, '', false)));
      return;
    }
    out.push({
      LogicalOperator: rootOp as ConditionLogicalOperator,
      GroupName: item.name,
      ContainedBy: '',
      NotCondition: !!item.not,
    });
    const groupOp = normalizeOperator(item.operator);
    item.members.forEach((m) => out.push(leafToRow(m, groupOp, item.name, true)));
  });
  return out;
};

/** Count of real conditions (group rows excluded). */
export const conditionCount = (tree: StTreeData): number =>
  (tree?.items ?? []).reduce((n, i) => n + (i.kind === 'condition' ? 1 : i.members.length), 0);

/** Legacy group-name rules (`CustomizeLogic.vb:257-270`, `:954-986`). Returns the message or `''`. */
export const groupNameProblem = (name: string, otherNames: string[]): string => {
  const trimmed = `${name ?? ''}`.trim();
  if (!trimmed) {
    return 'Invalid description.\nThe label cannot be blank.';
  }
  if (ST_GROUP_NAME_INVALID_CHARS.some((c) => trimmed.indexOf(c) > -1)) {
    return 'Invalid description.\nInvalid characters are: @ . ,!';
  }
  if ((otherNames ?? []).some((n) => `${n ?? ''}`.trim().toUpperCase() === trimmed.toUpperCase())) {
    return `${trimmed} is already defined.`;
  }
  return '';
};

/** Next free `Group Condition N`. */
export const nextGroupName = (existing: string[]): string => {
  const used = new Set((existing ?? []).map((name) => `${name ?? ''}`.trim().toUpperCase()));
  let n = 1;
  while (used.has(`GROUP CONDITION ${n}`)) {
    n++;
  }
  return `Group Condition ${n}`;
};

const operatorWord = (op: string): StSummaryOperator => (normalizeOperator(op) === ST_OR ? 'Or' : 'And');

const valueText = (row: SmarTrackRulesQualifyingConditions, e: StValueEntry): string => {
  if (row?.ElapsedCombo) {
    const days = `${e?.days ?? ''}`.trim();
    const hours = `${e?.hours ?? ''}`.trim();
    return [e?.attr ?? '', days ? `${days}d` : '', hours ? `${hours}h` : ''].filter((p) => !!p).join(' ');
  }
  if (row?.ConditionType === SmarTrackVariableType.Dictionary) {
    return e?.term?.Name ?? '';
  }
  return `${e?.text ?? ''}`.trim();
};

const summarizeLeaf = (leaf: StLeafData): StSummaryCondition => {
  const base = { not: !!leaf.not, field: leaf.row?.Variable?.Name ?? '' };
  if (leaf.mode === 'missing') {
    return { ...base, verb: 'is not entered', values: [], joiner: 'or', expectsValues: false };
  }
  const verb = leaf.mode === 'not' ? 'does not have a value of' : isLikeRow(leaf.row) ? 'is like' : 'has a value of';
  const values = (leaf.values ?? []).filter((v) => !isEmptyEntry(leaf.row, v)).map((v) => valueText(leaf.row, v));
  return { ...base, verb, values, joiner: leaf.mode === 'not' ? 'nor' : 'or', expectsValues: true };
};

export const summarizeTree = (tree: StTreeData): StSummary => ({
  operator: operatorWord(tree?.operator),
  items: (tree?.items ?? []).map((item, index): StSummaryItem =>
    item.kind === 'condition'
      ? { kind: 'condition', index, condition: summarizeLeaf(item) }
      : {
          kind: 'group',
          index,
          name: item.name,
          not: !!item.not,
          operator: operatorWord(item.operator),
          members: item.members.map((m) => summarizeLeaf(m)),
        }
  ),
});
