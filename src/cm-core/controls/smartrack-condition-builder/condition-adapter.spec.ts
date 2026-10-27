import { ConditionLogicalOperator, SmarTrackVariableType } from 'projects/cm-midas-api';
import {
  conditionCount,
  decodeValues,
  emptyValueEntry,
  encodeValues,
  fromFlat,
  groupNameProblem,
  isCheckboxSet,
  isDateLike,
  isEmptyEntry,
  isGroupRow,
  isLikeRow,
  modeOfRow,
  nextGroupName,
  StTreeData,
  summarizeTree,
  toFlat,
} from './condition-adapter';

describe('condition-adapter', () => {
  const row = (type: SmarTrackVariableType, extra: object = {}) => ({ ConditionType: type, ...extra } as never);
  const entry = (overrides: object = {}) => ({ ...emptyValueEntry(), ...overrides });
  const AND = ConditionLogicalOperator.And;
  const OR = ConditionLogicalOperator.Or;

  describe('row predicates', () => {
    it('recognises a group pseudo-row', () => {
      expect(isGroupRow({ GroupName: 'G' })).toBeTrue();
      expect(isGroupRow({ GroupName: 'G', Variable: { OID: 0, Name: '' } })).toBeTrue();
      expect(isGroupRow({ GroupName: 'G', Variable: { Name: 'x' } as never })).toBeTrue();
      expect(isGroupRow({ GroupName: 'G', Variable: { OID: 4, Name: 'x' } })).toBeFalse();
      expect(isGroupRow({})).toBeFalse();
      expect(isGroupRow(null)).toBeFalse();
    });

    it('recognises date fields', () => {
      expect(isDateLike(row(SmarTrackVariableType.Date))).toBeTrue();
      expect(isDateLike(row(SmarTrackVariableType.CombinedDateTime))).toBeTrue();
      expect(isDateLike(row(SmarTrackVariableType.FreeText))).toBeFalse();
      expect(isDateLike(null)).toBeFalse();
    });

    it('recognises Is Like by flag or type', () => {
      expect(isLikeRow(row(SmarTrackVariableType.FreeText, { IsLike: true }))).toBeTrue();
      expect(isLikeRow(row(SmarTrackVariableType.IsLike))).toBeTrue();
      expect(isLikeRow(row(SmarTrackVariableType.FreeText))).toBeFalse();
      expect(isLikeRow(null)).toBeFalse();
    });

    it('recognises a Y/N checkbox set', () => {
      const set = (items: object[] | undefined) => row(SmarTrackVariableType.SetOfCodes, { SetItems: items });
      expect(isCheckboxSet(set([{ InternalValue: 'Y' }, { InternalValue: 'N' }]))).toBeTrue();
      expect(isCheckboxSet(set([{ InternalValue: 'Y' }, {}]))).toBeFalse();
      expect(isCheckboxSet(set([{ InternalValue: 'Y' }, { InternalValue: 'N' }, { InternalValue: 'X' }]))).toBeFalse();
      expect(isCheckboxSet(set(undefined))).toBeFalse();
      expect(isCheckboxSet(row(SmarTrackVariableType.FreeText))).toBeFalse();
      expect(isCheckboxSet(null)).toBeFalse();
    });

    it('reads the value mode', () => {
      expect(modeOfRow({ CheckIfDataMissing: true, UnlessCondition: true })).toBe('missing');
      expect(modeOfRow({ UnlessCondition: true })).toBe('not');
      expect(modeOfRow({})).toBe('has');
      expect(modeOfRow(null)).toBe('has');
    });
  });

  describe('decodeValues', () => {
    it('strips "=" from a FreeText value', () => {
      const decoded = decodeValues(
        row(SmarTrackVariableType.FreeText, { ConditionValues: [{ Value: { OID: 0, Name: '=abc' } }] })
      );
      expect(decoded[0]?.text).toBe('abc');
    });

    it('returns nothing for no row or Is Not Entered', () => {
      expect(decodeValues(null)).toEqual([]);
      expect(
        decodeValues(row(SmarTrackVariableType.FreeText, { CheckIfDataMissing: true, ConditionValues: [{}] }))
      ).toEqual([]);
    });

    it('decodes elapsed rows', () => {
      const decoded = decodeValues(
        row(SmarTrackVariableType.FreeText, {
          ElapsedCombo: true,
          ConditionValues: [
            { ElapsedComboAttribute: '>', ElapsedComboDays: 3, ElapsedComboHours: '1.5' },
            { ElapsedComboDays: null },
            {},
            null,
          ],
        })
      );
      expect(decoded.map((d) => [d.attr, d.days, d.hours])).toEqual([
        ['>', '3', '1.5'],
        ['', '', ''],
        ['', '', ''],
        ['', '', ''],
      ]);
    });

    it('skips empty values and reads Is Like values', () => {
      const decoded = decodeValues(
        row(SmarTrackVariableType.IsLike, {
          ConditionValues: [null, {}, { IsLikeValue: null }, { IsLikeValue: 'ab%' }, { Value: {} }],
        })
      );
      expect(decoded.map((d) => d.text)).toEqual(['ab%', '']);
    });

    it('decodes an Is Like value of an empty string', () => {
      expect(decodeValues(row(SmarTrackVariableType.IsLike, { ConditionValues: [{ IsLikeValue: '' }] }))[0].text).toBe(
        ''
      );
    });

    it('maps a set value to its external text', () => {
      const decoded = decodeValues(
        row(SmarTrackVariableType.SetOfCodes, {
          SetItems: [{ InternalValue: 'Y', ExternalValue: 'Yes' }, { InternalValue: 'Q' }],
          ConditionValues: [{ Value: { Name: '=Y' } }, { Value: { Name: '=Q' } }, { Value: { Name: '=Z' } }],
        })
      );
      expect(decoded.map((d) => d.text)).toEqual(['Yes', 'Q', 'Z']);
    });

    it('keeps a set value with no set items', () => {
      expect(
        decodeValues(row(SmarTrackVariableType.SetOfCodes, { ConditionValues: [{ Value: { Name: '=Y' } }] }))[0].text
      ).toBe('Y');
    });

    it('strips "=" from a Range value', () => {
      expect(
        decodeValues(row(SmarTrackVariableType.Range, { ConditionValues: [{ Value: { Name: '=5' } }] }))[0].text
      ).toBe('5');
    });

    it('decodes a dictionary term, or none for an Is Like value', () => {
      const decoded = decodeValues(
        row(SmarTrackVariableType.Dictionary, {
          ConditionValues: [{ Value: { OID: 7, Code: 'ICU1', Name: 'ICU' } }, { Value: {} }, { IsLikeValue: 'x' }],
        })
      );
      expect(decoded.map((d) => d.term)).toEqual([{ OID: 7, Code: 'ICU1', Name: 'ICU' }, { OID: 0, Code: '', Name: '' }, null]);
    });

    it('keeps other types verbatim', () => {
      expect(
        decodeValues(row(SmarTrackVariableType.Date, { ConditionValues: [{ Value: { Name: '=01/02/2026' } }] }))[0].text
      ).toBe('=01/02/2026');
    });
  });

  describe('isEmptyEntry', () => {
    it('reads elapsed rows by Days and Hours', () => {
      const elapsed = row(SmarTrackVariableType.FreeText, { ElapsedCombo: true });
      expect(isEmptyEntry(elapsed, entry())).toBeTrue();
      expect(isEmptyEntry(elapsed, entry({ hours: '2' }))).toBeFalse();
      expect(isEmptyEntry(elapsed, null)).toBeTrue();
    });

    it('reads dictionary rows by term', () => {
      const dict = row(SmarTrackVariableType.Dictionary);
      expect(isEmptyEntry(dict, entry())).toBeTrue();
      expect(isEmptyEntry(dict, entry({ term: { OID: 0, Name: 'x' } }))).toBeTrue();
      expect(isEmptyEntry(dict, entry({ term: { Name: 'x' } }))).toBeTrue();
      expect(isEmptyEntry(dict, entry({ term: { OID: 2, Name: 'x' } }))).toBeFalse();
    });

    it('reads other rows by text', () => {
      expect(isEmptyEntry(row(SmarTrackVariableType.FreeText), entry({ text: '  ' }))).toBeTrue();
      expect(isEmptyEntry(row(SmarTrackVariableType.FreeText), entry({ text: 'a' }))).toBeFalse();
      expect(isEmptyEntry(null, null)).toBeTrue();
    });
  });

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

    it('encodes elapsed Hours, a bad Days and a missing attribute', () => {
      const elapsed = row(SmarTrackVariableType.FreeText, { ElapsedCombo: true });
      expect(encodeValues(elapsed, 'has', [entry({ attr: undefined, days: 'x', hours: '1.25' })])).toEqual([
        { ElapsedComboAttribute: '', ElapsedComboDays: 0, ElapsedComboHours: '1.25' },
      ]);
      expect(encodeValues(elapsed, 'has', [entry({ days: undefined, hours: '2' })])).toEqual([
        { ElapsedComboAttribute: '=', ElapsedComboHours: '2' },
      ]);
      expect(encodeValues(elapsed, 'has', [entry({ days: '2', hours: undefined })])).toEqual([
        { ElapsedComboAttribute: '=', ElapsedComboDays: 2 },
      ]);
    });

    it('prefixes "=" on a FreeText value', () => {
      const out = encodeValues(row(SmarTrackVariableType.FreeText), 'has', [{ ...emptyValueEntry(), text: 'abc' }]);
      expect(out[0].Value?.Name).toBe('=abc');
    });

    it('keeps a FreeText value that already starts with "=" or "["', () => {
      const out = encodeValues(row(SmarTrackVariableType.FreeText), 'has', [
        entry({ text: '=a' }),
        entry({ text: '[a' }),
      ]);
      expect(out.map((o) => o.Value.Name)).toEqual(['=a', '[a']);
    });

    it('sends Is Like values raw', () => {
      expect(encodeValues(row(SmarTrackVariableType.IsLike), 'has', [entry({ text: 'ab%' })])).toEqual([
        { IsLikeValue: 'ab%' },
      ]);
    });

    it('prefixes "=" on a Range value unless it is already an expression', () => {
      const out = encodeValues(
        row(SmarTrackVariableType.Range),
        'has',
        ['<5', '>5', '=5', '1-5', '5'].map((text) => entry({ text }))
      );
      expect(out.map((o) => o.Value.Name)).toEqual(['<5', '>5', '=5', '1-5', '=5']);
    });

    it('encodes a set value by its internal code', () => {
      const set = row(SmarTrackVariableType.SetOfCodes, { SetItems: [{ InternalValue: 'Y', ExternalValue: 'Yes' }] });
      const out = encodeValues(set, 'has', [entry({ text: 'Yes' }), entry({ text: 'Maybe' })]);
      expect(out.map((o) => o.Value.Name)).toEqual(['=Y', '']);
      expect(encodeValues(row(SmarTrackVariableType.SetOfCodes), 'has', [entry({ text: 'Yes' })])[0].Value.Name).toBe(
        ''
      );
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

    it("carries a dictionary term's Code when it has one", () => {
      const out = encodeValues(row(SmarTrackVariableType.Dictionary), 'has', [entry({ term: { OID: 7, Code: 'Q9', Name: 'X' } })]);
      expect(out[0].Value).toEqual({ Name: 'X', OID: 7, Code: 'Q9' });
    });

    it('encodes a dictionary term with no name', () => {
      const out = encodeValues(row(SmarTrackVariableType.Dictionary), 'has', [entry({ term: { OID: 4 } })]);
      expect(out[0].Value).toEqual({ Name: '', OID: 4 });
    });

    it('sends other types verbatim', () => {
      const out = encodeValues(row(SmarTrackVariableType.Date), 'not', [entry({ text: '01/02/2026' })]);
      expect(out[0].Value.Name).toBe('01/02/2026');
    });

    it('sends nothing for Is Not Entered or a missing values list', () => {
      expect(
        encodeValues(row(SmarTrackVariableType.FreeText), 'missing', [{ ...emptyValueEntry(), text: 'a' }])
      ).toEqual([]);
      expect(encodeValues(row(SmarTrackVariableType.FreeText), 'has', null)).toEqual([]);
    });
  });

  describe('fromFlat / toFlat', () => {
    const leafRow = (oid: number, extra: object = {}) =>
      row(SmarTrackVariableType.FreeText, { Variable: { OID: oid, Name: `F${oid}` }, LogicalOperator: AND, ...extra });

    it('reads an empty or missing list as an AND tree', () => {
      expect(fromFlat(null)).toEqual({ mode: 'And', operator: 'And', items: [] });
      expect(fromFlat([null])).toEqual({ mode: 'And', operator: 'And', items: [] });
    });

    it('takes the root operator from the first row', () => {
      const tree = fromFlat([leafRow(1, { LogicalOperator: OR }), leafRow(2, { LogicalOperator: OR })]);
      expect(tree.mode).toBe('Or');
      expect(tree.items.length).toBe(2);
    });

    it('infers Custom from a NOT', () => {
      expect(fromFlat([leafRow(1, { NotCondition: true })]).mode).toBe('Custom');
    });

    it('nests members under their group and keeps unknown owners at the root', () => {
      const tree = fromFlat([
        { GroupName: 'G', LogicalOperator: OR },
        leafRow(1, { ContainedBy: 'G', LogicalOperator: OR }),
        leafRow(2, { ContainedBy: 'G', LogicalOperator: AND }),
        leafRow(3, { ContainedBy: 'Nope' }),
      ]);
      const group = tree.items[0] as any;
      expect(tree.mode).toBe('Custom');
      expect(tree.operator).toBe('Or');
      expect(group.operator).toBe('Or');
      expect(group.members.length).toBe(2);
      expect(group.rootOp).toBeUndefined();
      expect(tree.items.length).toBe(2);
    });

    it('writes a Custom tree with group rows, member operators and NOTs', () => {
      const rows = toFlat(
        fromFlat([
          leafRow(1, { NotCondition: true }),
          { GroupName: 'G', NotCondition: true },
          leafRow(2, { ContainedBy: 'G', LogicalOperator: OR, CheckIfDataMissing: true }),
        ])
      );
      expect(rows.map((r) => [r.GroupName, r.ContainedBy, r.LogicalOperator, r.NotCondition])).toEqual([
        ['', '', 'And', true],
        ['G', '', 'And', true],
        ['', 'G', 'Or', false],
      ]);
      expect(rows[2].CheckIfDataMissing).toBeTrue();
    });

    it('flattens groups and clears NOT outside Custom', () => {
      const tree: StTreeData = {
        ...fromFlat([{ GroupName: 'G' }, leafRow(1, { ContainedBy: 'G', NotCondition: true })]),
        mode: 'Or',
      };
      const rows = toFlat(tree);
      expect(rows.length).toBe(1);
      expect(rows[0].LogicalOperator).toBe('Or');
      expect(rows[0].NotCondition).toBeFalse();
      expect(rows[0].ContainedBy).toBe('');
    });

    it('never marks an Is Like row as Does Not Have Value', () => {
      const [written] = toFlat(
        fromFlat([row(SmarTrackVariableType.IsLike, { Variable: { OID: 1 }, UnlessCondition: true })])
      );
      expect(written.UnlessCondition).toBeFalse();
    });

    it('writes nothing for a missing tree and defaults a Custom operator to And', () => {
      expect(toFlat(null)).toEqual([]);
      const rows = toFlat({ mode: 'Custom', operator: undefined, items: fromFlat([leafRow(1)]).items });
      expect(rows[0].LogicalOperator).toBe('And');
    });

    it('counts real conditions only', () => {
      expect(conditionCount(fromFlat([leafRow(1), { GroupName: 'G' }, leafRow(2, { ContainedBy: 'G' })]))).toBe(2);
      expect(conditionCount(null)).toBe(0);
    });
  });

  describe('group names', () => {
    it('rejects a blank name', () => {
      expect(groupNameProblem('  ', [])).toContain('cannot be blank');
      expect(groupNameProblem(null, [])).toContain('cannot be blank');
    });

    it('rejects legacy invalid characters', () => {
      expect(groupNameProblem('A.B', [])).toContain('Invalid characters');
    });

    it('rejects a duplicate, ignoring case and spaces', () => {
      expect(groupNameProblem(' risk ', ['RISK'])).toBe('risk is already defined.');
      expect(groupNameProblem('Risk', [null, 'Other'])).toBe('');
      expect(groupNameProblem('Risk', null)).toBe('');
    });

    it('finds the next free default name', () => {
      expect(nextGroupName(null)).toBe('Group Condition 1');
      expect(nextGroupName(['group condition 1', ' Group Condition 2 ', null])).toBe('Group Condition 3');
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
            LogicalOperator: OR,
            ConditionValues: [dictValue('Fall'), dictValue('Near Miss')],
          }),
          row(SmarTrackVariableType.FreeText, {
            ...variable(2, 'Unit'),
            LogicalOperator: OR,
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
            joiner: 'or',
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
            joiner: 'nor',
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
          { GroupName: 'High risk', NotCondition: true, LogicalOperator: AND } as never,
          row(SmarTrackVariableType.FreeText, {
            ...variable(2, 'Age'),
            ContainedBy: 'High risk',
            LogicalOperator: OR,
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

    it('summarizes a missing tree as empty', () => {
      expect(summarizeTree(null)).toEqual({ operator: 'And', items: [] });
    });

    it('formats elapsed values', () => {
      const summary = summarizeTree(
        fromFlat([
          row(SmarTrackVariableType.FreeText, {
            ...variable(1, 'Length of stay'),
            ElapsedCombo: true,
            ConditionValues: [
              { ElapsedComboAttribute: '>', ElapsedComboDays: 3, ElapsedComboHours: '2' },
              { ElapsedComboAttribute: '<', ElapsedComboHours: '4' },
            ],
          }),
        ])
      );
      expect((summary.items[0] as any).condition.values).toEqual(['> 3d 2h', '< 4h']);
    });

    it('joins Has value values with or, and Does not have value values with nor', () => {
      const summary = summarizeTree(
        fromFlat([
          row(SmarTrackVariableType.Dictionary, {
            ...variable(1, 'Unit'),
            ConditionValues: [dictValue('ICU'), dictValue('ER')],
          }),
          row(SmarTrackVariableType.Dictionary, {
            ...variable(2, 'Severity'),
            UnlessCondition: true,
            ConditionValues: [dictValue('Minor'), dictValue('Moderate')],
          }),
          row(SmarTrackVariableType.IsLike, { ...variable(3, 'Notes'), ConditionValues: [{ IsLikeValue: 'a%' }] }),
          row(SmarTrackVariableType.FreeText, { ...variable(4, 'Room'), CheckIfDataMissing: true }),
        ])
      );

      expect(summary.items.map((i: any) => [i.condition.verb, i.condition.joiner])).toEqual([
        ['has a value of', 'or'],
        ['does not have a value of', 'nor'],
        ['is like', 'or'],
        ['is not entered', 'or'],
      ]);
    });

    it('labels Is Like and a condition with no field', () => {
      const summary = summarizeTree(
        fromFlat([row(SmarTrackVariableType.IsLike, { ConditionValues: [{ IsLikeValue: 'ab%' }] })])
      );
      expect((summary.items[0] as any).condition).toEqual(
        jasmine.objectContaining({ field: '', verb: 'is like', values: ['ab%'] })
      );
    });

    it('tolerates a leaf without values, a nameless term, and blank parts', () => {
      const tree: StTreeData = {
        mode: 'And',
        operator: 'And',
        items: [
          { kind: 'condition', row: row(SmarTrackVariableType.FreeText), not: false, mode: 'has', values: undefined },
          {
            kind: 'condition',
            row: row(SmarTrackVariableType.Dictionary),
            not: false,
            mode: 'has',
            values: [entry({ term: { OID: 2 } })],
          },
          {
            kind: 'condition',
            row: row(SmarTrackVariableType.FreeText, { ElapsedCombo: true }),
            not: false,
            mode: 'has',
            values: [entry({ attr: undefined, days: '1', hours: undefined }), entry({ days: undefined, hours: '3' })],
          },
          {
            kind: 'condition',
            row: row(SmarTrackVariableType.FreeText),
            not: false,
            mode: 'has',
            values: [entry({ text: ' a ' })],
          },
        ],
      };
      expect(summarizeTree(tree).items.map((i: any) => i.condition.values)).toEqual([[], [''], ['1d', '= 3h'], ['a']]);
    });
  });
});
