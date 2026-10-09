import { SmarTrackRulesQualifyingConditions } from 'projects/cm-midas-api';
import {
  conditionEditorKind,
  conditionValueLines,
  conditionValuesFromRows,
  deriveLogicMode,
  dictionaryForCondition,
  emptyValueRow,
  flattenConditions,
  nestConditions,
  operatorForNewCondition,
  removeCustomLogic,
  rowsFromCondition,
  vbInteger,
} from './condition-tree';

/** Condition-list spec: LoadConditions / ConditionsGet / UpdateConditionValues / SelectCondition parity. */
describe('condition-tree', () => {
  const plain = (name: string, op: 'And' | 'Or' = 'And', extra: Partial<SmarTrackRulesQualifyingConditions> = {}) => ({
    Variable: { OID: 1, Name: name },
    LogicalOperator: op,
    ...extra,
  });

  it('nests and flattens back in ConditionsGet order', () => {
    const flat: SmarTrackRulesQualifyingConditions[] = [
      plain('A'),
      { GroupName: 'G', LogicalOperator: 'And' },
      plain('B', 'Or', { ContainedBy: 'G' }),
      plain('C', 'Or', { ContainedBy: 'G' }),
      plain('D'),
    ];
    const nodes = nestConditions(flat);
    expect(nodes.length).toBe(3);
    expect(nodes[1].children.length).toBe(2);
    expect(flattenConditions(nodes)).toEqual(flat);
  });

  it('keeps a member of an unknown group at the top level instead of dropping it (executor decision)', () => {
    const nodes = nestConditions([plain('A', 'And', { ContainedBy: 'Missing' })]);
    expect(nodes.length).toBe(1);
    expect(nodes[0].cond.ContainedBy).toBe('');
  });

  it('derives the Condition Logic radio (LoadConditions)', () => {
    expect(deriveLogicMode([])).toBe('And');
    expect(deriveLogicMode(nestConditions([plain('A', 'Or'), plain('B', 'Or')]))).toBe('Or');
    expect(deriveLogicMode(nestConditions([plain('A'), plain('B', 'And', { NotCondition: true })]))).toBe('Custom');
    expect(deriveLogicMode(nestConditions([{ GroupName: 'G' }, plain('B', 'And', { ContainedBy: 'G' })]))).toBe('Custom');
  });

  it('switching from Custom to AND/OR dissolves groups and NOT (RemoveGroups)', () => {
    const nodes = nestConditions([
      plain('A', 'And', { NotCondition: true }),
      { GroupName: 'G', LogicalOperator: 'And', NotCondition: true },
      plain('B', 'And', { ContainedBy: 'G', NotCondition: true }),
    ]);
    const result = removeCustomLogic(nodes, 'Or');
    expect(flattenConditions(result)).toEqual([
      plain('A', 'Or', { NotCondition: false }),
      plain('B', 'Or', { ContainedBy: '', NotCondition: false }),
    ]);
  });

  it('new conditions get the operator of the logic mode (dicField_Validated)', () => {
    const nodes = nestConditions([plain('A', 'Or')]);
    expect(operatorForNewCondition(nodes, 'And')).toBe('And');
    expect(operatorForNewCondition(nodes, 'Or')).toBe('Or');
    expect(operatorForNewCondition(nodes, 'Custom')).toBe('Or');
  });

  describe('values (UpdateConditionValues / SelectCondition)', () => {
    it('free text gets "=" unless it starts with "=" or "[" (contains)', () => {
      const cond = plain('F', 'And', { ConditionType: 'FreeText' });
      const values = conditionValuesFromRows(cond, [
        { ...emptyValueRow(), text: 'abc' },
        { ...emptyValueRow(), text: '[part' },
        { ...emptyValueRow(), text: '' },
      ]);
      expect(values).toEqual([{ Value: { OID: 0, Name: '=abc' } }, { Value: { OID: 0, Name: '[part' } }]);
      expect(rowsFromCondition({ ...cond, ConditionValues: values }).map((r) => r.text)).toEqual(['abc', '[part']);
    });

    it('range keeps operators and dashes; set-of-codes maps External ↔ Internal', () => {
      const range = plain('R', 'And', { ConditionType: 'Range' });
      expect(conditionValuesFromRows(range, [{ ...emptyValueRow(), text: '1-5' }, { ...emptyValueRow(), text: '7' }])).toEqual([
        { Value: { OID: 0, Name: '1-5' } },
        { Value: { OID: 0, Name: '=7' } },
      ]);
      const set = plain('S', 'And', { ConditionType: 'SetOfCodes', SetItems: [{ InternalValue: 'Y', ExternalValue: 'Yes' }] });
      const values = conditionValuesFromRows(set, [{ ...emptyValueRow(), text: 'Yes' }]);
      expect(values).toEqual([{ Value: { OID: 0, Name: '=Y' } }]);
      expect(rowsFromCondition({ ...set, ConditionValues: values })[0].text).toBe('Yes');
      expect(conditionEditorKind(set)).toBe('set');
    });

    it('Is Like values go to IsLikeValue', () => {
      const cond = plain('L', 'And', { ConditionType: 'FreeText', IsLike: true });
      expect(conditionValuesFromRows(cond, [{ ...emptyValueRow(), text: 'AB%' }])).toEqual([{ IsLikeValue: 'AB%' }]);
    });

    it('dictionary values keep the term OID', () => {
      const cond = plain('D', 'And', { ConditionType: 'Dictionary', ConditionDictionary: 7 });
      expect(conditionValuesFromRows(cond, [{ ...emptyValueRow(), text: 'Smith', oid: 12 }])).toEqual([{ Value: { OID: 12, Name: 'Smith' } }]);
      expect(dictionaryForCondition(cond)).toBe('Employees_7');
      expect(dictionaryForCondition(plain('X'))).toBeNull();
    });

    it('elapsed combos write attribute, integer days and hours', () => {
      const cond = plain('E', 'And', { ElapsedCombo: true });
      expect(conditionValuesFromRows(cond, [{ ...emptyValueRow(), op: '<', days: '2.5', hours: '' }])).toEqual([
        { ElapsedComboAttribute: '<', ElapsedComboDays: 2 },
      ]);
      expect(vbInteger('3.5')).toBe(4);
      expect(conditionValueLines({ ...cond, ConditionValues: [{ ElapsedComboAttribute: '<', ElapsedComboDays: 3, ElapsedComboHours: '4' }] })).toEqual([
        'Has Value: <3 days,4 hours',
      ]);
    });

    it('Is Not Entered clears the values', () => {
      const cond = plain('N', 'And', { ConditionType: 'FreeText', CheckIfDataMissing: true });
      expect(conditionValuesFromRows(cond, [{ ...emptyValueRow(), text: 'x' }])).toEqual([]);
      expect(conditionValueLines(cond)).toEqual(['Is Not Entered']);
    });
  });

  it('renders the legacy value lines (Has Value / Or, Does Not Have Value / Nor, Contains)', () => {
    expect(
      conditionValueLines(
        plain('A', 'And', { ConditionType: 'Range', ConditionValues: [{ Value: { Name: '=1' } }, { Value: { Name: '=2' } }] })
      )
    ).toEqual(['Has Value: 1', 'Or: 2']);
    expect(
      conditionValueLines(
        plain('A', 'And', { ConditionType: 'Range', UnlessCondition: true, ConditionValues: [{ Value: { Name: '=1' } }, { Value: { Name: '=2' } }] })
      )
    ).toEqual(['Does Not Have Value: 1', 'Nor: 2']);
    expect(
      conditionValueLines(
        plain('A', 'And', { ConditionType: 'FreeText', ConditionValues: [{ Value: { Name: '[abc' } }, { Value: { Name: '=x' } }] })
      )
    ).toEqual(['Contains: abc', 'Or Has Value: x']);
  });
});
