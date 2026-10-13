import { ConditionLogicalOperator, SmarTrackVariableType } from 'projects/cm-midas-api';
import { decodeValues, emptyValueEntry, encodeValues, fromFlat, summarizeTree } from './condition-adapter';

describe('condition-adapter', () => {
  const row = (type: SmarTrackVariableType, extra: object = {}) => ({ ConditionType: type, ...extra } as never);

  describe('encodeValues', () => {
    it('skips an untouched elapsed row (operator defaults to "=")', () => {
      const elapsed = row(SmarTrackVariableType.FreeText, { ElapsedCombo: true });
      expect(encodeValues(elapsed, 'has', [emptyValueEntry()])).toEqual([]);
    });

    it('sends an elapsed row once Days is entered', () => {
      const elapsed = row(SmarTrackVariableType.FreeText, { ElapsedCombo: true });
      const out = encodeValues(elapsed, 'has', [{ ...emptyValueEntry(), attr: '>', days: '3' }]);
      expect(out[0].ElapsedComboAttribute).toBe('>');
      expect(out[0].ElapsedComboDays).toBe(3);
    });

    it('prefixes "=" on a FreeText value', () => {
      const out = encodeValues(row(SmarTrackVariableType.FreeText), 'has', [{ ...emptyValueEntry(), text: 'abc' }]);
      expect(out[0].Value?.Name).toBe('=abc');
    });

    it('sends a Dictionary term as Name and OID, and skips a row with no term', () => {
      const dict = row(SmarTrackVariableType.Dictionary);
      const out = encodeValues(dict, 'has', [
        { ...emptyValueEntry(), term: { OID: 7, Name: 'X' } },
        { ...emptyValueEntry(), text: 'typed but no term' },
      ]);
      expect(out.length).toBe(1);
      expect(out[0].Value).toEqual({ OID: 7, Name: 'X' });
    });

    it('sends nothing for Is Not Entered', () => {
      expect(
        encodeValues(row(SmarTrackVariableType.FreeText), 'missing', [{ ...emptyValueEntry(), text: 'a' }])
      ).toEqual([]);
    });
  });

  describe('decodeValues', () => {
    it('strips "=" from a FreeText value', () => {
      const decoded = decodeValues(
        row(SmarTrackVariableType.FreeText, { ConditionValues: [{ Value: { OID: 0, Name: '=abc' } }] })
      );
      expect(decoded[0]?.text).toBe('abc');
    });
  });

  describe('summarizeTree', () => {
    const variable = (OID: number, Name: string) => ({ Variable: { OID, Name } });
    const dictValue = (Name: string) => ({ Value: { OID: 1, Name } });

    it('summarizes root conditions with their values and the root operator', () => {
      const summary = summarizeTree(
        fromFlat([
          row(SmarTrackVariableType.Dictionary, {
            ...variable(1, 'Event type'),
            LogicalOperator: ConditionLogicalOperator.Or,
            ConditionValues: [dictValue('Fall'), dictValue('Near Miss')],
          }),
          row(SmarTrackVariableType.FreeText, {
            ...variable(2, 'Unit'),
            LogicalOperator: ConditionLogicalOperator.Or,
            UnlessCondition: true,
            ConditionValues: [{ Value: { OID: 0, Name: '=ICU' } }],
          }),
        ])
      );

      expect(summary.operator).toBe('Or');
      expect(summary.items).toEqual([
        {
          kind: 'condition',
          index: 0,
          condition: {
            not: false,
            field: 'Event type',
            verb: 'has a value of',
            values: ['Fall', 'Near Miss'],
            expectsValues: true,
          },
        },
        {
          kind: 'condition',
          index: 1,
          condition: {
            not: false,
            field: 'Unit',
            verb: 'does not have a value of',
            values: ['ICU'],
            expectsValues: true,
          },
        },
      ]);
    });

    it('takes no values for Is Not Entered, but shows a date field its values', () => {
      const summary = summarizeTree(
        fromFlat([
          row(SmarTrackVariableType.FreeText, { ...variable(1, 'Unit'), CheckIfDataMissing: true }),
          row(SmarTrackVariableType.Date, {
            ...variable(2, 'Admit date'),
            UnlessCondition: true,
            ConditionValues: [{ Value: { OID: 0, Name: '01/02/2026' } }],
          }),
        ])
      );

      expect(summary.items.map((i: any) => [i.condition.verb, i.condition.values, i.condition.expectsValues])).toEqual([
        ['is not entered', [], false],
        ['does not have a value of', ['01/02/2026'], true],
      ]);
    });

    it('summarizes a NOT group with its members and inner operator', () => {
      const summary = summarizeTree(
        fromFlat([
          row(SmarTrackVariableType.FreeText, { ...variable(1, 'Unit') }),
          { GroupName: 'High risk', NotCondition: true, LogicalOperator: ConditionLogicalOperator.And } as never,
          row(SmarTrackVariableType.FreeText, {
            ...variable(2, 'Age'),
            ContainedBy: 'High risk',
            LogicalOperator: ConditionLogicalOperator.Or,
            NotCondition: true,
          }),
          row(SmarTrackVariableType.FreeText, { ...variable(3, 'Status'), ContainedBy: 'High risk' }),
        ])
      );

      const group = summary.items[1] as any;
      expect(group.kind).toBe('group');
      expect(group.index).toBe(1);
      expect(group.name).toBe('High risk');
      expect(group.not).toBeTrue();
      expect(group.operator).toBe('Or');
      expect(group.members.map((m: any) => [m.field, m.not, m.values])).toEqual([
        ['Age', true, []],
        ['Status', false, []],
      ]);
    });
  });
});
