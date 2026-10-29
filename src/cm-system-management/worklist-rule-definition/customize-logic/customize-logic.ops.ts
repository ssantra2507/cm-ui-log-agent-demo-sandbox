import { ConditionNode, cloneNodes, isGroupNode, LogicOperator, newConditionNode, operatorText } from '../models/condition-tree';
import { GROUP_NAME_PREFIX, INVALID_GROUP_NAME_CHARACTERS, LOGIC_MESSAGES } from '../models/worklist-rule-definition.constants';

/*
 * Customize Logic (legacy Utilities/CustomizeLogic.vb) as pure operations over the nested condition list, so
 * the dialog component stays thin and every rule is unit-tested.
 *
 * Decision T0.18b: a nested list with up/down instead of the legacy drag-and-drop tree. Up/Down walk the
 * flattened visual order, which is exactly what the legacy arrow buttons did (`btnUpArrow_Click` /
 * `btnDownArrow_Click` with `GetPreviousNode` / `GetNextNode`): a condition moving up past a group enters it
 * as its last member, the first member moving up leaves it (and the mirror image going down). Groups only
 * swap with their top-level neighbours — groups never nest (legacy "Attempted move is not allowed.").
 * Operators stay positional, as in legacy, where the moved node takes the operator of the slot it lands in.
 */

/**
 * A selected row. `level` is `-1` for the top level, otherwise the index of the group whose members are
 * meant; `index` is the entry within that level; `operator` selects the operator row AFTER that entry.
 */
export interface LogicSelection {
  level: number;
  index: number;
  operator: boolean;
}

export interface LogicResult {
  items: ConditionNode[];
  selection: LogicSelection | null;
  error?: string;
}

const levelOf = (items: ConditionNode[], level: number): ConditionNode[] =>
  level < 0 ? items : items[level]?.children ?? [];

export const selectedNode = (items: ConditionNode[], selection: LogicSelection | null): ConditionNode | null =>
  selection && !selection.operator ? levelOf(items, selection.level)[selection.index] ?? null : null;

/** Number of groups already defined — legacy `mnGroups` after `LoadConditions`. */
export const groupCount = (items: ConditionNode[]): number => items.filter((node) => isGroupNode(node)).length;

const groupNameTaken = (items: ConditionNode[], name: string, exceptIndex = -1): boolean =>
  items.some((node, index) => index !== exceptIndex && isGroupNode(node) && node.cond.GroupName.toUpperCase() === name.toUpperCase());

/** `btnAddGroup_Click` (L897-941): a new empty group at the end, joined with the last entry's operator. */
export const addGroup = (source: ConditionNode[], counter: number): LogicResult & { counter: number } => {
  const items = cloneNodes(source);
  const op = operatorText(items[items.length - 1]?.cond);
  let next = counter;
  let name: string;
  do {
    next += 1;
    name = `${GROUP_NAME_PREFIX}${next}`;
  } while (groupNameTaken(items, name));
  const group = newConditionNode({ GroupName: name, LogicalOperator: op, NotCondition: false });
  items.push(group);
  return { items, counter: next, selection: { level: -1, index: items.length - 1, operator: false } };
};

/**
 * `btnDeleteGroup_Click` (L1364-1413): Ungroup moves the members to the top level at the group's place,
 * each joined with the group's operator; a group with no members is simply deleted ("Delete Group").
 */
export const ungroup = (source: ConditionNode[], groupIndex: number): LogicResult => {
  const items = cloneNodes(source);
  const group = items[groupIndex];
  if (!isGroupNode(group)) {
    return { items: source, selection: null };
  }
  const op = operatorText(group.cond);
  const members = group.children.map((child) => {
    child.cond.ContainedBy = '';
    child.cond.LogicalOperator = op;
    return { ...child, children: [] };
  });
  items.splice(groupIndex, 1, ...members);
  const selection = members.length > 0 ? { level: -1, index: groupIndex + members.length - 1, operator: false } : null;
  return { items, selection };
};

/** `chkNot_CheckedChanged` (L847-870). */
export const setNot = (source: ConditionNode[], selection: LogicSelection | null, value: boolean): ConditionNode[] => {
  const items = cloneNodes(source);
  const node = selectedNode(items, selection);
  if (node) {
    node.cond.NotCondition = value;
  }
  return items;
};

/** `rb_CheckChanged` → `OperatorSet` (L752-779): one operator for every entry of the selected level. */
export const setLevelOperator = (source: ConditionNode[], level: number, op: LogicOperator): ConditionNode[] => {
  const items = cloneNodes(source);
  levelOf(items, level).forEach((node) => (node.cond.LogicalOperator = op));
  return items;
};

/** Swap two entries of one level, keeping the operators where they were (positional). */
const swap = (list: ConditionNode[], a: number, b: number): void => {
  const opA = list[a].cond.LogicalOperator;
  const opB = list[b].cond.LogicalOperator;
  [list[a], list[b]] = [list[b], list[a]];
  list[a].cond.LogicalOperator = opA;
  list[b].cond.LogicalOperator = opB;
};

export const canMoveUp = (items: ConditionNode[], selection: LogicSelection | null): boolean => {
  if (!selectedNode(items, selection)) {
    return false;
  }
  return selection.level >= 0 || selection.index > 0;
};

export const canMoveDown = (items: ConditionNode[], selection: LogicSelection | null): boolean => {
  if (!selectedNode(items, selection)) {
    return false;
  }
  return selection.level >= 0 || selection.index < items.length - 1;
};

const notAllowed = (source: ConditionNode[], selection: LogicSelection | null): LogicResult => ({
  items: source,
  selection,
  error: LOGIC_MESSAGES.moveNotAllowed,
});

export const moveUp = (source: ConditionNode[], selection: LogicSelection | null): LogicResult => {
  if (!canMoveUp(source, selection)) {
    return notAllowed(source, selection);
  }
  const items = cloneNodes(source);
  if (selection.level < 0) {
    const at = selection.index;
    const node = items[at];
    const previous = items[at - 1];
    if (!isGroupNode(node) && isGroupNode(previous)) {
      // MoveNodeUp L98-119: enters the group above as its last member.
      const last = previous.children[previous.children.length - 1];
      node.cond.ContainedBy = previous.cond.GroupName;
      node.cond.LogicalOperator = last ? operatorText(last.cond) : 'And';
      items.splice(at, 1);
      previous.children.push(node);
      return { items, selection: { level: at - 1, index: previous.children.length - 1, operator: false } };
    }
    swap(items, at, at - 1);
    return { items, selection: { level: -1, index: at - 1, operator: false } };
  }
  const group = items[selection.level];
  const index = selection.index;
  if (index === 0) {
    // btnUpArrow_Click L1325-1350: the first member leaves the group, landing just above it.
    const [node] = group.children.splice(0, 1);
    node.cond.ContainedBy = '';
    node.cond.LogicalOperator = operatorText(group.cond);
    items.splice(selection.level, 0, node);
    return { items, selection: { level: -1, index: selection.level, operator: false } };
  }
  swap(group.children, index, index - 1);
  return { items, selection: { level: selection.level, index: index - 1, operator: false } };
};

export const moveDown = (source: ConditionNode[], selection: LogicSelection | null): LogicResult => {
  if (!canMoveDown(source, selection)) {
    return notAllowed(source, selection);
  }
  const items = cloneNodes(source);
  if (selection.level < 0) {
    const at = selection.index;
    const node = items[at];
    const next = items[at + 1];
    if (!isGroupNode(node) && isGroupNode(next)) {
      // MoveNodeDown: enters the group below as its first member.
      const first = next.children[0];
      node.cond.ContainedBy = next.cond.GroupName;
      node.cond.LogicalOperator = first ? operatorText(first.cond) : 'And';
      items.splice(at, 1);
      next.children.unshift(node);
      return { items, selection: { level: at, index: 0, operator: false } };
    }
    swap(items, at, at + 1);
    return { items, selection: { level: -1, index: at + 1, operator: false } };
  }
  const group = items[selection.level];
  const index = selection.index;
  if (index === group.children.length - 1) {
    // btnDownArrow_Click L1290-1311: the last member leaves the group, landing just below it.
    const [node] = group.children.splice(index, 1);
    node.cond.ContainedBy = '';
    node.cond.LogicalOperator = operatorText(group.cond);
    items.splice(selection.level + 1, 0, node);
    return { items, selection: { level: -1, index: selection.level + 1, operator: false } };
  }
  swap(group.children, index, index + 1);
  return { items, selection: { level: selection.level, index: index + 1, operator: false } };
};

/**
 * `tvwConditions_AfterLabelEdit` (L943-994): blank, `@ . , !` and duplicate (case-insensitive) names are
 * refused with the legacy messages; an accepted name is written to the group and to every member's
 * `ContainedBy`.
 */
export const renameGroup = (source: ConditionNode[], groupIndex: number, name: string): LogicResult => {
  const selection: LogicSelection = { level: -1, index: groupIndex, operator: false };
  const label = name ?? '';
  if (label.length === 0) {
    return { items: source, selection, error: LOGIC_MESSAGES.blankLabel };
  }
  if (INVALID_GROUP_NAME_CHARACTERS.some((character) => label.includes(character))) {
    return { items: source, selection, error: LOGIC_MESSAGES.invalidCharacters };
  }
  if (groupNameTaken(source, label, groupIndex)) {
    return { items: source, selection, error: LOGIC_MESSAGES.groupNameDuplicate(label) };
  }
  const items = cloneNodes(source);
  const group = items[groupIndex];
  if (!isGroupNode(group)) {
    return { items: source, selection: null };
  }
  group.cond.GroupName = label;
  group.children.forEach((child) => (child.cond.ContainedBy = label));
  return { items, selection };
};

/** `ConditionsCheck` (L427-453): every group needs at least one member. */
export const emptyGroupError = (items: ConditionNode[]): { message: string; index: number } | null => {
  const index = items.findIndex((node) => isGroupNode(node) && node.children.length === 0);
  return index < 0 ? null : { message: LOGIC_MESSAGES.groupHasNoConditions(items[index].cond.GroupName), index };
};
