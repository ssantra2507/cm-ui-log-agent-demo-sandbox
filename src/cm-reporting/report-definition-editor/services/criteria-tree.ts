import { ReporTrackReportParameter } from 'projects/cm-midas-api/model/reporTrackReportParameter';
import {
  LIST_OPERATORS,
  LogicalJoin,
  operatorLabel,
  ParameterType,
  RANGE_OPERATORS,
  ReportOperator,
  VALUELESS_OPERATORS,
} from './record-selection-data';

/**
 * Record selection's nested groups (user decision 2026-09-28, C-3 / D-28): legacy `SQLReporting/ParameterGrouping.vb`
 * ("Custom AND/OR Logic") and `Reporting/ReportParameter.vb`, as pure functions. Legacy paths are relative to
 * `grc-cm-application-midasplus`.
 *
 * Legacy has no NOT toggle: negation is only through the `Not*` / `IsNot*` operators. Order is array order; the panel
 * reorders by drag and drop (`moveCriterion`, user decision 2026-09-30).
 */

/** A criterion or group with its members. Order is array order (legacy has no Order field). */
export interface CriterionNode {
  parameter: ReporTrackReportParameter;
  children: CriterionNode[];
}

/** True for a group parameter. */
export const isGroup = (parameter: ReporTrackReportParameter): boolean =>
  parameter?.ParameterType === ParameterType.ParameterGroup;

/** True for an indicator criterion. */
export const isIndicator = (parameter: ReporTrackReportParameter): boolean =>
  parameter?.ParameterType === ParameterType.Indicator;

/**
 * Build the tree from `ContainerParameterOID` (`ParameterGrouping.vb:383-425`). A container id that names no GROUP in
 * the list makes the parameter a root — the same outcome as legacy's `Nothing` container reference.
 */
export const buildCriteriaTree = (parameters: readonly ReporTrackReportParameter[]): CriterionNode[] => {
  const list = parameters ?? [];
  const nodes = new Map<ReporTrackReportParameter, CriterionNode>();
  list.forEach((parameter) => nodes.set(parameter, { parameter, children: [] }));
  const groupsByOid = new Map<number, CriterionNode>();
  list.forEach((parameter) => {
    if (isGroup(parameter) && parameter.OID) {
      groupsByOid.set(parameter.OID, nodes.get(parameter));
    }
  });
  const roots: CriterionNode[] = [];
  list.forEach((parameter) => {
    const node = nodes.get(parameter);
    const container = parameter.ContainerParameterOID ? groupsByOid.get(parameter.ContainerParameterOID) : undefined;
    if (container && container !== node) {
      container.children.push(node);
    } else {
      roots.push(node);
    }
  });
  return roots;
};

/** Tree → array, parent group BEFORE its members — legacy `SaveTree` order (`ParameterGrouping.vb:468-486`). */
export const flattenCriteriaTree = (roots: readonly CriterionNode[]): ReporTrackReportParameter[] => {
  const out: ReporTrackReportParameter[] = [];
  const walk = (node: CriterionNode): void => {
    out.push(node.parameter);
    node.children.forEach(walk);
  };
  roots.forEach(walk);
  return out;
};

/** The three "Criteria Joined By" modes (`SQLReporting/ReporTrack.vb:1547-1613`). */
export type CriteriaMode = 'AND' | 'OR' | 'Custom';

/** Custom whenever a group exists; otherwise OR only when every criterion joins with OR. */
export const criteriaMode = (parameters: readonly ReporTrackReportParameter[]): CriteriaMode => {
  const list = parameters ?? [];
  if (list.some(isGroup)) {
    return 'Custom';
  }
  return list.length && list.every((p) => (p.LogicalJoin ?? LogicalJoin.And).toUpperCase() === LogicalJoin.Or)
    ? 'OR'
    : 'AND';
};

/** Legacy warning when leaving Custom with groups present (`ReporTrack.vb:8259-8262`). */
export const leaveCustomWarning = (join: string): string =>
  'This report contains advanced selection criteria join logic.\n' +
  `This operation will remove that logic and reset the joins to ${join}.\n` +
  'Click OK to continue or choose Cancel to halt this operation and keep the existing joins.';

/** Legacy message when Custom is chosen while an indicator criterion exists (`ReporTrack.vb:8227-8233`). */
export const INDICATOR_BLOCKS_CUSTOM_MESSAGE =
  'This report contains at least one Indicator-based selection criterion.\n' +
  'Custom join logic for Indicator-based selection criterion is not supported at this time\n' +
  'Your join type will be reset to "AND".';

/** AND / OR: remove every group, clear every container, set every join (`ReporTrack.vb:8272-8301`). */
export const applyFlatMode = (
  parameters: readonly ReporTrackReportParameter[],
  join: 'AND' | 'OR'
): ReporTrackReportParameter[] =>
  (parameters ?? []).filter((p) => !isGroup(p)).map((p) => ({ ...p, ContainerParameterOID: 0, LogicalJoin: join }));

/** The parameters directly inside a container (`0` = root). */
export const levelMembers = (
  parameters: readonly ReporTrackReportParameter[],
  containerOid: number
): ReporTrackReportParameter[] => {
  const groupOids = new Set((parameters ?? []).filter((p) => isGroup(p) && p.OID).map((p) => p.OID));
  return (parameters ?? []).filter((p) => {
    const container = p.ContainerParameterOID && groupOids.has(p.ContainerParameterOID) ? p.ContainerParameterOID : 0;
    return container === (containerOid ?? 0);
  });
};

/** The level's operator — the first member's join, AND when the level is empty. */
export const levelJoin = (parameters: readonly ReporTrackReportParameter[], containerOid: number): 'AND' | 'OR' =>
  (levelMembers(parameters, containerOid)[0]?.LogicalJoin ?? LogicalJoin.And).toUpperCase() === LogicalJoin.Or
    ? 'OR'
    : 'AND';

/**
 * One level shares one operator: changing a level's AND/OR applies it to every sibling at that level
 * (`AndOrGroupNodeChange`, `ParameterGrouping.vb:544-563`).
 */
export const setLevelJoin = (
  parameters: readonly ReporTrackReportParameter[],
  containerOid: number,
  join: 'AND' | 'OR'
): ReporTrackReportParameter[] => {
  const siblings = new Set(levelMembers(parameters, containerOid));
  return (parameters ?? []).map((p) => (siblings.has(p) ? { ...p, LogicalJoin: join } : p));
};

/**
 * A new group as legacy creates one (`ParameterGrouping.vb:637-640`, `:875-877`): "New Parameter Group N" (N = 1 +
 * existing groups), `ParameterGroup`, and `Operator` left at enum 0, which persists as "Between"
 * (`Reporting/ReportParameter.vb:40`; `ServerCall.vb:996`). `DisplayInSelCritSpFld` True.
 */
export const newGroup = (
  parameters: readonly ReporTrackReportParameter[],
  containerOid: number,
  tempOid: number
): ReporTrackReportParameter => ({
  OID: tempOid,
  ParameterType: ParameterType.ParameterGroup,
  DisplayName: `New Parameter Group ${(parameters ?? []).filter(isGroup).length + 1}`,
  LogicalJoin: levelJoin(parameters, containerOid),
  ContainerParameterOID: containerOid ?? 0,
  Operator: 'Between',
  DisplayInSelCritSpFld: true,
  DataSourceFields: [],
  PredicateValues: [],
});

/** A group and every group nested in it. */
export const groupAndDescendants = (parameters: readonly ReporTrackReportParameter[], groupOid: number): Set<number> => {
  const ids = new Set<number>([groupOid]);
  let grew = true;
  while (grew) {
    grew = false;
    (parameters ?? []).forEach((p) => {
      if (isGroup(p) && p.OID && !ids.has(p.OID) && ids.has(p.ContainerParameterOID)) {
        ids.add(p.OID);
        grew = true;
      }
    });
  }
  return ids;
};

/**
 * Move a criterion or group into a container (`0` = root) — legacy drag onto a group node (`ParameterGrouping.vb:
 * 648-667`; groups nest without a depth limit). It takes the target level's operator. A group can never move into
 * itself or a descendant (the input is returned unchanged).
 */
export const moveToContainer = (
  parameters: readonly ReporTrackReportParameter[],
  parameter: ReporTrackReportParameter,
  containerOid: number
): ReporTrackReportParameter[] => {
  if (
    isGroup(parameter) &&
    parameter.OID &&
    containerOid &&
    groupAndDescendants(parameters, parameter.OID).has(containerOid)
  ) {
    return [...(parameters ?? [])];
  }
  const without = (parameters ?? []).filter((p) => p !== parameter);
  const moved = { ...parameter, ContainerParameterOID: containerOid ?? 0, LogicalJoin: levelJoin(without, containerOid) };
  return flattenCriteriaTree(buildCriteriaTree([...without, moved]));
};

/**
 * Drag-and-drop move: into `containerOid` (`0` = root), placed before `before` when given, else last. Same guards and
 * join rule as `moveToContainer`; array order is the persisted order.
 */
export const moveCriterion = (
  parameters: readonly ReporTrackReportParameter[],
  parameter: ReporTrackReportParameter,
  containerOid: number,
  before: ReporTrackReportParameter | null
): ReporTrackReportParameter[] => {
  if (
    before === parameter ||
    (isGroup(parameter) && parameter.OID && containerOid && groupAndDescendants(parameters, parameter.OID).has(containerOid))
  ) {
    return [...(parameters ?? [])];
  }
  const without = (parameters ?? []).filter((p) => p !== parameter);
  const moved = { ...parameter, ContainerParameterOID: containerOid ?? 0, LogicalJoin: levelJoin(without, containerOid) };
  const at = before ? without.indexOf(before) : -1;
  const next = at >= 0 ? [...without.slice(0, at), moved, ...without.slice(at)] : [...without, moved];
  return flattenCriteriaTree(buildCriteriaTree(next));
};

/**
 * Remove a group. Legacy returns the group's criteria to its unused list (`ParameterGrouping.vb:937-958`) and refuses
 * to save while any criterion is unused (`:283`); with no separate unused list here, the members move up to the
 * group's own container instead — every criterion stays part of the logic.
 */
export const removeGroup = (
  parameters: readonly ReporTrackReportParameter[],
  group: ReporTrackReportParameter
): ReporTrackReportParameter[] => {
  const parent = group.ContainerParameterOID ?? 0;
  const others = (parameters ?? []).filter((p) => p !== group);
  const parentJoin = levelJoin(others, parent);
  const rest = others.map((p) =>
    p.ContainerParameterOID === group.OID ? { ...p, ContainerParameterOID: parent, LogicalJoin: parentJoin } : p
  );
  return flattenCriteriaTree(buildCriteriaTree(rest));
};

/**
 * Delete a criterion — `Report.Parameters.Remove(obj)` then `RemoveEmptyGroups()` (`ReporTrack.vb:6905-6920`;
 * `ReportParameter.vb:489-511`): ONE pass, so an outer group whose only member was an emptied inner group survives.
 * No confirmation in legacy.
 */
export const removeCriterion = (
  parameters: readonly ReporTrackReportParameter[],
  parameter: ReporTrackReportParameter
): ReporTrackReportParameter[] => {
  const rest = (parameters ?? []).filter((p) => p !== parameter);
  return rest.filter((p) => !isGroup(p) || rest.some((member) => member.ContainerParameterOID === p.OID));
};

/**
 * Drop every group that holds no criterion — legacy's `SaveTree` discards empty groups when the grouping is saved
 * (`ParameterGrouping.vb:487-505`). Repeated until stable, so a group left holding only emptied groups goes too.
 */
export const dropEmptyGroups = (parameters: readonly ReporTrackReportParameter[]): ReporTrackReportParameter[] => {
  let list = [...(parameters ?? [])];
  let changed = true;
  while (changed) {
    const next = list.filter((p) => !isGroup(p) || list.some((member) => member.ContainerParameterOID === p.OID));
    changed = next.length !== list.length;
    list = next;
  }
  return list;
};

/**
 * Fills each returned parameter's missing `DataType` from the matching parameter that was SENT.
 *
 * `DataType` is a derived, read-only value (legacy `ReportParameter.DataType`, `Reporting/ReportParameter.vb:71-89`)
 * that the server computes on its LOAD path only — a save response echoes the parameters without it. Adopting that
 * response as-is left every criterion untyped, so the run-time prompt (`parameter-processor.service.ts`, which keys
 * date pickers off `DataType`) fell back to plain text boxes for every date criterion until the next full load.
 *
 * Matched by the criterion's identity (fields, formula, operator, name) first, `OID` only as a fallback: a save can
 * renumber OIDs (a new criterion's temporary negative OID among them), so an OID alone could pair a criterion with a
 * DIFFERENT one's type. A type the server DID return always wins.
 */
export const carryParameterDataTypes = (
  returned: readonly ReporTrackReportParameter[] | null | undefined,
  sent: readonly ReporTrackReportParameter[] | null | undefined
): ReporTrackReportParameter[] => {
  const identity = (p: ReporTrackReportParameter): string =>
    [(p.DataSourceFields ?? []).join('|'), p.FormulaOID ?? 0, p.Operator ?? '', p.DisplayName ?? ''].join('~');
  const typed = (sent ?? []).filter((p) => !!p?.DataType);
  const byOid = new Map(typed.filter((p) => p.OID != null).map((p) => [p.OID, p.DataType]));
  const byIdentity = new Map(typed.map((p) => [identity(p), p.DataType]));
  return (returned ?? []).map((p) => {
    if (!p || p.DataType) {
      return p;
    }
    const carried = byIdentity.get(identity(p)) ?? byOid.get(p.OID);
    return carried ? { ...p, DataType: carried } : p;
  });
};

/** Characters a group name or criterion value may not contain, same repo-wide rule as `noInvalidCacheCharacters`. */
export const GROUP_NAME_INVALID_CHARS = ['^', '~', '\\'];

/**
 * Group-name rule: non-blank, none of the Cache-reserved characters `~ ^ \` — the same repo-wide rule as
 * `noInvalidCacheCharacters` (`cm-core/classes/validators.ts`), used e.g. by Concurrent Review Comments. Message
 * style matches `noInvalidCacheCharactersErrMsg` — "Cannot contain x" / "x or y" / "x, y, or z" — listing only the
 * invalid characters actually present. Returns the message or `''`.
 */
export const groupNameError = (name: string): string => {
  if (!(name ?? '').trim()) {
    return 'The label cannot be blank';
  }
  const found = GROUP_NAME_INVALID_CHARS.filter((char) => name.includes(char));
  if (!found.length) {
    return '';
  }
  const message =
    found.length === 1
      ? found[0]
      : `${found.slice(0, -1).join(', ')}${found.length > 2 ? ',' : ''} or ${found[found.length - 1]}`;
  return `Cannot contain ${message}`;
};

/**
 * Save-gate sweep of the whole record-selection tree for the Cache-reserved characters `~ ^ \` — group names
 * (`groupNameError`) and criterion values (`PredicateValues`), since each is edited and validated in its own
 * dialog, but a tree built or edited before that validation existed can still carry one through to Save.
 * Returns `''` when the tree is clean, else the same "Cannot contain …" message a dialog would have shown.
 */
export const recordSelectionCacheError = (parameters: readonly ReporTrackReportParameter[]): string => {
  for (const parameter of parameters ?? []) {
    if (isGroup(parameter)) {
      const error = groupNameError(parameter.DisplayName ?? '');
      if (error && error !== 'The label cannot be blank') {
        return error;
      }
    }
    for (const term of parameter.PredicateValues ?? []) {
      const text = (parameter.PredicateValuesIsCode ? term?.Code : term?.Name) ?? '';
      const found = GROUP_NAME_INVALID_CHARS.filter((char) => text.includes(char));
      if (found.length) {
        const message =
          found.length === 1
            ? found[0]
            : `${found.slice(0, -1).join(', ')}${found.length > 2 ? ',' : ''} or ${found[found.length - 1]}`;
        return `Cannot contain ${message}`;
      }
    }
  }
  return '';
};

/** A value as shown: `Code` when `PredicateValuesIsCode`, else `Name` (`ReportParameter.vb:435-468`). */
export const predicateText = (parameter: ReporTrackReportParameter, index: number): string => {
  const term = parameter?.PredicateValues?.[index];
  return (parameter?.PredicateValuesIsCode ? term?.Code : term?.Name) ?? '';
};

/**
 * One criterion as a line — legacy grid read-out (`ReDrawReportParameters`, `ReporTrack.vb:5228-5302`): `<Ask>` for a
 * prompted criterion, `<List>` for a list, both values for a range.
 */
export const criterionSummary = (parameter: ReporTrackReportParameter): string => {
  if (isGroup(parameter)) {
    return parameter.DisplayName ?? '';
  }
  const operator = operatorLabel(parameter.Operator ?? '');
  const name = parameter.DisplayName ?? '';
  if (isIndicator(parameter)) {
    if (parameter.PromptForValues) {
      return `${name} <Ask>`;
    }
    const facilities = parameter.IndAllFacilities
      ? 'All facilities'
      : (parameter.IndicatorFacilities ?? []).map((f) => f.Name).join(', ');
    return `${name} ${predicateText(parameter, 0)} - ${predicateText(parameter, 1)}${facilities ? ` (${facilities})` : ''}`;
  }
  if (VALUELESS_OPERATORS.includes(parameter.Operator as ReportOperator)) {
    return `${name} ${operator}`;
  }
  if (parameter.PromptForValues) {
    return `${name} ${operator} <Ask>`;
  }
  if (LIST_OPERATORS.includes(parameter.Operator as ReportOperator)) {
    const values = (parameter.PredicateValues ?? []).map((_, i) => `"${predicateText(parameter, i)}"`).join(' ');
    return `${name} ${operator} <List>${values} <End List>`;
  }
  if (RANGE_OPERATORS.includes(parameter.Operator as ReportOperator)) {
    return `${name} ${operator} "${predicateText(parameter, 0)}" and "${predicateText(parameter, 1)}"`;
  }
  return `${name} ${operator} "${predicateText(parameter, 0)}"`;
};

/** A criterion split into panel chips (prototype `renderCriterionPills`, `ReportDefinitionPage.tsx:1729-1777`). */
export interface CriterionChips {
  field: string;
  /** Operator label; empty for an indicator. */
  operator: string;
  /** Value chips; empty for value-less operators and prompted criteria. */
  values: string[];
  /** Values chosen at report time. */
  ask: boolean;
  indicator: boolean;
  /** Indicator only: "M/yyyy – M/yyyy" and the facility read-out. */
  dates: string;
  facilities: string;
}

/** Chips for one criterion; a range is one "v1 – v2" chip, a list one chip per value. */
export const criterionChips = (parameter: ReporTrackReportParameter): CriterionChips => {
  const field = parameter?.DisplayName ?? '';
  if (isIndicator(parameter)) {
    const start = predicateText(parameter, 0);
    const end = predicateText(parameter, 1);
    const count = (parameter.IndicatorFacilities ?? []).length;
    return {
      field,
      operator: '',
      values: [],
      ask: !!parameter.PromptForValues,
      indicator: true,
      dates: parameter.PromptForValues || !(start || end) ? '' : `${start || '—'} – ${end || '—'}`,
      facilities: parameter.PromptForValues
        ? ''
        : parameter.IndAllFacilities
          ? 'All facilities'
          : count
            ? `${count} ${count === 1 ? 'facility' : 'facilities'}`
            : '',
    };
  }
  const op = parameter?.Operator as ReportOperator;
  const base = { field, operator: operatorLabel(parameter?.Operator ?? ''), indicator: false, dates: '', facilities: '' };
  if (VALUELESS_OPERATORS.includes(op)) {
    return { ...base, values: [], ask: false };
  }
  if (parameter?.PromptForValues) {
    return { ...base, values: [], ask: true };
  }
  if (RANGE_OPERATORS.includes(op)) {
    return { ...base, values: [`${predicateText(parameter, 0)} – ${predicateText(parameter, 1)}`], ask: false };
  }
  return { ...base, values: (parameter?.PredicateValues ?? []).map((_, i) => predicateText(parameter, i)), ask: false };
};

/** Legacy mandatory-value message (`Utilities/FieldProcessingBaseForm.vb:659-663`). */
export const VALUE_REQUIRED_MESSAGE = 'You must make an entry in the Value(s) field before data can be saved.';
