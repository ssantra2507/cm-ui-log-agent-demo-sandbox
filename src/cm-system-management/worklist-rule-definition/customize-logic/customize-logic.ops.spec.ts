import { SmarTrackRulesQualifyingConditions } from 'projects/cm-midas-api';
import { conditionEntryCount, flattenConditions, nestConditions } from '../models/condition-tree';
import { LOGIC_MESSAGES } from '../models/worklist-rule-definition.constants';
import {
  addGroup,
  canMoveDown,
  canMoveUp,
  emptyGroupError,
  groupCount,
  moveDown,
  moveUp,
  renameGroup,
  setLevelOperator,
  setNot,
  ungroup,
} from './customize-logic.ops';

/** Customize Logic spec (T15c): legacy CustomizeLogic.vb behaviour over the nested list (T0.18b). */
describe('customize-logic.ops', () => {
  const cond = (name: string, op: 'And' | 'Or' = 'And', extra: Partial<SmarTrackRulesQualifyingConditions> = {}) => ({
    Variable: { OID: name.charCodeAt(0), Name: name },
    LogicalOperator: op,
    ...extra,
  });
  const names = (items: ReturnType<typeof nestConditions>) =>
    flattenConditions(items).map((c) => (c.GroupName ? `[${c.GroupName}]` : `${c.Variable.Name}${c.ContainedBy ? `<${c.ContainedBy}>` : ''}`));

  it('keeps the legacy messages verbatim', () => {
    expect(LOGIC_MESSAGES.twoOrMoreConditions).toBe('Customized logic can only be defined on two or more conditions.');
    expect(LOGIC_MESSAGES.groupHasNoConditions('Group Condition 1')).toBe('Group Condition 1 has no conditions.');
    expect(LOGIC_MESSAGES.groupNameDuplicate('G')).toBe('G is already defined.');
    expect(LOGIC_MESSAGES.moveNotAllowed).toBe('Attempted move is not allowed.');
    expect(LOGIC_MESSAGES.invalidCharacters).toBe('Invalid description.\nInvalid characters are: @ . ,!');
    expect(LOGIC_MESSAGES.blankLabel).toBe('Invalid description.\nThe label cannot be blank.');
  });

  it('Add Group appends "Group Condition n" joined with the last operator', () => {
    const items = nestConditions([cond('A', 'Or'), cond('B', 'Or')]);
    const result = addGroup(items, groupCount(items));
    expect(result.counter).toBe(1);
    expect(result.items[2].cond.GroupName).toBe('Group Condition 1');
    expect(result.items[2].cond.LogicalOperator).toBe('Or');
    expect(result.selection).toEqual({ level: -1, index: 2, operator: false });
    expect(items.length).toBe(2);
  });

  it('a condition moving up past a group enters it as its last member; moving up again leaves it', () => {
    let items = addGroup(nestConditions([cond('A'), cond('B')]), 0).items; // A, B, [G1]
    items = moveDown(items, { level: -1, index: 1, operator: false }).items; // B enters G1
    expect(names(items)).toEqual(['A', '[Group Condition 1]', 'B<Group Condition 1>']);
    const out = moveUp(items, { level: 1, index: 0, operator: false });
    expect(names(out.items)).toEqual(['A', 'B', '[Group Condition 1]']);
    expect(out.selection).toEqual({ level: -1, index: 1, operator: false });
  });

  it('moving a top-level condition down into the group below makes it the first member', () => {
    let items = addGroup(nestConditions([cond('A'), cond('B')]), 0).items;
    items = moveDown(items, { level: -1, index: 1, operator: false }).items;
    const result = moveUp(items, { level: -1, index: 2, operator: false });
    // A (top, index 0) — group at index 1 has B; nothing at index 2 → not allowed
    expect(result.error).toBe(LOGIC_MESSAGES.moveNotAllowed);
    const into = moveDown(items, { level: -1, index: 0, operator: false });
    expect(names(into.items)).toEqual(['[Group Condition 1]', 'A<Group Condition 1>', 'B<Group Condition 1>']);
  });

  it('the last member moving down leaves the group, landing after it', () => {
    let items = addGroup(nestConditions([cond('A'), cond('B')]), 0).items;
    items = moveDown(items, { level: -1, index: 1, operator: false }).items;
    const result = moveDown(items, { level: 1, index: 0, operator: false });
    expect(names(result.items)).toEqual(['A', '[Group Condition 1]', 'B']);
    expect(result.items[2].cond.ContainedBy).toBe('');
  });

  it('swaps keep the operators positional; first-up and last-down are disabled at the top level', () => {
    const items = nestConditions([cond('A', 'And'), cond('B', 'Or'), cond('C', 'And')]);
    expect(canMoveUp(items, { level: -1, index: 0, operator: false })).toBeFalse();
    expect(canMoveDown(items, { level: -1, index: 2, operator: false })).toBeFalse();
    const result = moveDown(items, { level: -1, index: 0, operator: false });
    expect(names(result.items)).toEqual(['B', 'A', 'C']);
    expect(result.items.map((n) => n.cond.LogicalOperator)).toEqual(['And', 'Or', 'And']);
  });

  it('groups only swap with their neighbours (never nest)', () => {
    let items = addGroup(nestConditions([cond('A'), cond('B')]), 0).items;
    items = addGroup(items, 1).items; // A, B, [G1], [G2]
    const result = moveUp(items, { level: -1, index: 3, operator: false });
    expect(names(result.items)).toEqual(['A', 'B', '[Group Condition 2]', '[Group Condition 1]']);
  });

  it('Ungroup moves members to the top level with the group operator; an empty group is deleted', () => {
    const flat: SmarTrackRulesQualifyingConditions[] = [
      cond('A', 'Or'),
      { GroupName: 'G', LogicalOperator: 'Or' },
      cond('B', 'And', { ContainedBy: 'G' }),
      cond('C', 'And', { ContainedBy: 'G' }),
    ];
    const items = nestConditions(flat);
    const result = ungroup(items, 1);
    expect(names(result.items)).toEqual(['A', 'B', 'C']);
    expect(result.items.map((n) => n.cond.LogicalOperator)).toEqual(['Or', 'Or', 'Or']);
    const empty = ungroup(addGroup(nestConditions([cond('A'), cond('B')]), 0).items, 2);
    expect(names(empty.items)).toEqual(['A', 'B']);
  });

  it('Not and the level operator', () => {
    const flat: SmarTrackRulesQualifyingConditions[] = [
      cond('A'),
      { GroupName: 'G', LogicalOperator: 'And' },
      cond('B', 'And', { ContainedBy: 'G' }),
      cond('C', 'And', { ContainedBy: 'G' }),
    ];
    let items = nestConditions(flat);
    items = setNot(items, { level: -1, index: 1, operator: false }, true);
    expect(items[1].cond.NotCondition).toBeTrue();
    items = setLevelOperator(items, 1, 'Or');
    expect(items[1].children.map((n) => n.cond.LogicalOperator)).toEqual(['Or', 'Or']);
    expect(items[0].cond.LogicalOperator).toBe('And');
  });

  it('Rename refuses blank, invalid characters and duplicates, and renames ContainedBy', () => {
    const flat: SmarTrackRulesQualifyingConditions[] = [
      { GroupName: 'G1', LogicalOperator: 'And' },
      cond('B', 'And', { ContainedBy: 'G1' }),
      { GroupName: 'G2', LogicalOperator: 'And' },
      cond('C', 'And', { ContainedBy: 'G2' }),
    ];
    const items = nestConditions(flat);
    expect(renameGroup(items, 0, '').error).toBe(LOGIC_MESSAGES.blankLabel);
    expect(renameGroup(items, 0, 'a.b').error).toBe(LOGIC_MESSAGES.invalidCharacters);
    expect(renameGroup(items, 0, 'g2').error).toBe('g2 is already defined.');
    const ok = renameGroup(items, 0, 'Renal');
    expect(ok.error).toBeUndefined();
    expect(names(ok.items)).toEqual(['[Renal]', 'B<Renal>', '[G2]', 'C<G2>']);
  });

  it('OK refuses a group with no conditions', () => {
    const items = addGroup(nestConditions([cond('A'), cond('B')]), 0).items;
    expect(emptyGroupError(items)).toEqual({ message: 'Group Condition 1 has no conditions.', index: 2 });
    expect(emptyGroupError(nestConditions([cond('A')]))).toBeNull();
  });

  it('fewer than two entries cannot be customised (FormDataLoad L798-803)', () => {
    expect(conditionEntryCount(nestConditions([cond('A')]))).toBe(1);
    expect(conditionEntryCount(nestConditions([cond('A'), cond('B')]))).toBe(2);
  });
});
