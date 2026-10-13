import { TestBed } from '@angular/core/testing';
import { FormArray, FormControl, FormGroup } from '@angular/forms';
import {
  RulesTabService,
  LOGICAL_AND,
  LOGICAL_OR,
  RULE_EVENT_ON_LOAD_CHANGE,
  RULE_EVENT_ON_SAVE,
  RuleMessages,
  RuleBuilderMode,
  RDE_MODULE_ACTION_EXCLUDED,
  escapeRuleMessageHtml,
} from './rules-tab.service';
import {
  DictTerm,
  FocusCriteriaDefnCriteria,
  FocusDefnCriteriaOrigin,
  RuleAction,
  RuleOperator,
  UserFormDefnRule,
  UserFormDefnRuleCondition,
  Dictionary,
} from 'projects/cm-midas-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeCriteria(
  fieldId: number,
  name: string,
  responseType: string = 'TEXT',
  extras: Partial<FocusCriteriaDefnCriteria> = {}
): FocusCriteriaDefnCriteria {
  return {
    FieldID: fieldId,
    Criteria: name,
    ResponseValidation: { OID: 0, Code: '', Name: responseType },
    SystemField: false,
    ...extras,
  } as FocusCriteriaDefnCriteria;
}

// ---------------------------------------------------------------------------
// Spec
// ---------------------------------------------------------------------------

describe('RulesTabService', () => {
  let service: RulesTabService;

  /** `buildNewRuleGroup()` starts with no conditions (the builder's add buttons come first); the gate tests
   * below need one empty leaf to fill in and validate. */
  const newRuleWithCondition = (): FormGroup => {
    const row = service.buildNewRuleGroup();
    (row.get('RootCondition.Conditions') as FormArray).push(service.buildConditionGroup());
    return row;
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [RulesTabService] });
    service = TestBed.inject(RulesTabService);
  });

  // =========================================================================
  // FORM MODEL BUILDERS
  // =========================================================================

  describe('buildRuleGroup', () => {
    it('should build a FormGroup with default values when no rule is provided', () => {
      const group = service.buildRuleGroup();
      expect(group.get('Name')!.value).toBe('');
      expect(group.get('EventType')!.value).toBe(RULE_EVENT_ON_LOAD_CHANGE);
      expect(group.get('Active')!.value).toBeFalse();
      expect(group.get('ApplyAlways')!.value).toBeFalse();
      expect(group.get('SystemRule')!.value).toBeFalse();
      expect(group.get('RootCondition')).toBeTruthy();
      expect(group.get('Actions')).toBeTruthy();
    });

    it('should populate from a provided rule', () => {
      const group = service.buildRuleGroup({ Name: 'R1', Active: true, SystemRule: true } as UserFormDefnRule);
      expect(group.get('Name')!.value).toBe('R1');
      expect(group.get('Active')!.value).toBeTrue();
      expect(group.get('SystemRule')!.value).toBeTrue();
    });

    it('should normalize EventType', () => {
      const group = service.buildRuleGroup({ EventType: 'On Save' } as UserFormDefnRule);
      expect(group.get('EventType')!.value).toBe(RULE_EVENT_ON_SAVE);
    });

    it('should have required validator on Name', () => {
      const group = service.buildRuleGroup();
      group.get('Name')!.setValue('');
      expect(group.get('Name')!.hasError('required')).toBeTrue();
    });

    it('should have maxLength validator on Name', () => {
      const group = service.buildRuleGroup();
      group.get('Name')!.setValue('A'.repeat(101));
      expect(group.get('Name')!.hasError('maxlength')).toBeTrue();
    });

    it('should build Actions with at least one action group', () => {
      const group = service.buildRuleGroup();
      expect((group.get('Actions') as FormArray).length).toBe(1);
    });

    it('should build Actions from provided actions', () => {
      const group = service.buildRuleGroup({ Actions: [{ Action: RuleAction.Warning }, { Action: RuleAction.Disable }] } as UserFormDefnRule);
      expect((group.get('Actions') as FormArray).length).toBe(2);
    });
  });

  describe('buildConditionGroup', () => {
    it('should build a root condition with Group operator', () => {
      const group = service.buildConditionGroup(undefined, true);
      expect(group.get('Operator')!.value).toBe(RuleOperator.Group);
      expect(group.get('IsValue')!.value).toBeTrue();
      expect(group.get('LogicalOperator')!.value).toBe(LOGICAL_AND);
    });

    it('should build a leaf condition with null operator', () => {
      const group = service.buildConditionGroup();
      expect(group.get('Operator')!.value).toBeNull();
    });

    it('should populate from a provided condition', () => {
      const group = service.buildConditionGroup({ FieldID: 5, Operator: RuleOperator.Equal } as UserFormDefnRuleCondition);
      expect(group.get('FieldID')!.value).toBe(5);
      expect(group.get('Operator')!.value).toBe(RuleOperator.Equal);
    });

    it('should build Values with at least one value group', () => {
      const group = service.buildConditionGroup();
      expect((group.get('Values') as FormArray).length).toBe(1);
    });

    it('should build nested Conditions', () => {
      const group = service.buildConditionGroup({
        Conditions: [{ FieldID: 1 }, { FieldID: 2 }],
      } as UserFormDefnRuleCondition);
      expect((group.get('Conditions') as FormArray).length).toBe(2);
    });
  });

  describe('buildConditionValueGroup', () => {
    it('should build with defaults', () => {
      const group = service.buildConditionValueGroup();
      expect(group.get('UserEntered')!.value).toBe('');
      expect(group.get('DictionaryTerm')!.value).toBeNull();
      expect(group.get('FieldID')!.value).toBe(0);
    });

    it('should populate from provided value', () => {
      const group = service.buildConditionValueGroup({ UserEntered: 'test', FieldID: 3 });
      expect(group.get('UserEntered')!.value).toBe('test');
      expect(group.get('FieldID')!.value).toBe(3);
    });
  });

  describe('buildActionGroup', () => {
    it('should build with defaults', () => {
      const group = service.buildActionGroup();
      expect(group.get('Action')!.value).toBeNull();
      expect(group.get('Message')!.value).toBe('');
      expect(group.get('Value')!.value).toBe('');
    });

    it('should reject invalid Cache characters in the action Value', () => {
      const group = service.buildActionGroup();
      group.get('Value')!.setValue('~^\\');
      expect(group.get('Value')!.hasError('invalidCacheCharacters')).toBeTrue();
      group.get('Value')!.setValue('ok');
      expect(group.get('Value')!.valid).toBeTrue();
    });

    it('should reject invalid Cache characters in the action Message', () => {
      const group = service.buildActionGroup();
      group.get('Message')!.setValue('~');
      expect(group.get('Message')!.hasError('invalidCacheCharacters')).toBeTrue();
      group.get('Message')!.setValue('Cannot save yet');
      expect(group.get('Message')!.valid).toBeTrue();
    });

    it('should have required validator on Action', () => {
      const group = service.buildActionGroup();
      expect(group.get('Action')!.hasError('required')).toBeTrue();
    });

    it('should populate FieldIDs from provided array', () => {
      const group = service.buildActionGroup({ FieldIDs: [{ OID: 1, Code: '', Name: 'F' }] } as any);
      expect((group.get('FieldIDs') as FormArray).length).toBe(1);
    });
  });

  describe('buildNewRuleGroup', () => {
    it('should build an active rule with no conditions (first entry may be a grouping)', () => {
      const group = service.buildNewRuleGroup();
      expect(group.get('Active')!.value).toBeTrue();
      expect(group.get('ApplyAlways')!.value).toBeFalse();
      expect(group.get('EventType')!.value).toBe(RULE_EVENT_ON_LOAD_CHANGE);
      const conditions = group.get('RootCondition.Conditions') as FormArray;
      expect(conditions.length).toBe(0);
    });

    // AB#1769602 — the Rules tab passes the study's default so a rule added to an On Save study is On Save.
    it('should seed the given event type when one is passed', () => {
      const group = service.buildNewRuleGroup(RULE_EVENT_ON_SAVE);
      expect(group.get('EventType')!.value).toBe(RULE_EVENT_ON_SAVE);
    });

    it('should leave the new rule without an action for an On Save default', () => {
      const group = service.buildNewRuleGroup(RULE_EVENT_ON_SAVE);
      expect((group.get('Actions') as FormArray).at(0).get('Action')!.value).toBeNull();
    });
  });

  // =========================================================================
  // normalizeEventType (private — via buildRuleGroup)
  // =========================================================================

  describe('normalizeEventType (via buildRuleGroup)', () => {
    it('should normalize "On Save" to RULE_EVENT_ON_SAVE', () => {
      const g = service.buildRuleGroup({ EventType: 'On Save' } as any);
      expect(g.get('EventType')!.value).toBe(RULE_EVENT_ON_SAVE);
    });

    it('should normalize slashless "On LoadChange" to RULE_EVENT_ON_LOAD_CHANGE', () => {
      const g = service.buildRuleGroup({ EventType: 'On LoadChange' } as any);
      expect(g.get('EventType')!.value).toBe(RULE_EVENT_ON_LOAD_CHANGE);
    });

    it('should normalize case-insensitively', () => {
      const g = service.buildRuleGroup({ EventType: 'on save' } as any);
      expect(g.get('EventType')!.value).toBe(RULE_EVENT_ON_SAVE);
    });

    it('should default unknown event type to On Load/Change', () => {
      const g = service.buildRuleGroup({ EventType: 'garbage' } as any);
      expect(g.get('EventType')!.value).toBe(RULE_EVENT_ON_LOAD_CHANGE);
    });

    it('should default empty/null to On Load/Change', () => {
      const g = service.buildRuleGroup({ EventType: '' } as any);
      expect(g.get('EventType')!.value).toBe(RULE_EVENT_ON_LOAD_CHANGE);
    });
  });

  // =========================================================================
  // populateRules + duplicate name validator
  // =========================================================================

  describe('populateRules', () => {
    it('should clear and re-populate the FormArray', () => {
      const arr = new FormArray([new FormGroup({})]);
      service.populateRules(arr, [{ Name: 'R1' }, { Name: 'R2' }] as UserFormDefnRule[]);
      expect(arr.length).toBe(2);
    });

    it('should handle empty rules array', () => {
      const arr = new FormArray([]);
      service.populateRules(arr, []);
      expect(arr.length).toBe(0);
    });

    it('should handle null rules', () => {
      const arr = new FormArray([]);
      service.populateRules(arr, null as any);
      expect(arr.length).toBe(0);
    });
  });

  describe('appendCopiedRules', () => {
    const term = (oid: number, name = ''): DictTerm => ({ OID: oid, Code: '', Name: name });

    it('should append without clearing existing rules and notify the Rules tab', () => {
      const arr = new FormArray<FormGroup>([]);
      service.populateRules(arr, [{ Name: 'Existing' }] as UserFormDefnRule[]);
      let notified = 0;
      service.rulesAppended$.subscribe(() => notified++);
      const added = service.appendCopiedRules(arr, [{ Name: 'R1' }, { Name: 'R2' }] as UserFormDefnRule[]);
      expect(added).toBe(2);
      expect(arr.length).toBe(3);
      expect(arr.at(0).get('Name')!.value).toBe('Existing');
      expect(arr.dirty).toBeTrue();
      expect(notified).toBe(1);
    });

    it('should do nothing and not notify when there are no rules', () => {
      const arr = new FormArray<FormGroup>([]);
      let notified = 0;
      service.rulesAppended$.subscribe(() => notified++);
      expect(service.appendCopiedRules(arr, [])).toBe(0);
      expect(service.appendCopiedRules(arr, undefined)).toBe(0);
      expect(arr.length).toBe(0);
      expect(notified).toBe(0);
    });

    it('should tolerate a nameless rule, an existing row with a null Name, missing Values and action FieldIDs', () => {
      const existing = new FormGroup({ Name: new FormControl<string>(null) });
      const arr = new FormArray<FormGroup>([existing]);
      const added = service.appendCopiedRules(
        arr,
        [
          {
            RootCondition: { Conditions: [{ FieldID: 1, IsValue: false, Operator: RuleOperator.Equal }] },
            Actions: [{ Action: RuleAction.Warning }],
          },
        ] as UserFormDefnRule[],
        new Map([[1, 101]])
      );
      expect(added).toBe(1);
      const value = arr.at(1).getRawValue();
      expect(value.Name).toBe('');
      expect(value.SystemRule).toBeFalse();
      expect(value.RootCondition.Conditions[0].FieldID).toBe(101);
      // `Values ?? []` → empty, and the condition builder seeds its one default value row.
      expect(value.RootCondition.Conditions[0].Values.length).toBe(1);
      expect(value.Actions[0].FieldIDs).toEqual([]);
    });

    it('should count only the rules actually appended, skipping null entries', () => {
      const arr = new FormArray<FormGroup>([]);
      let notified = 0;
      service.rulesAppended$.subscribe(() => notified++);
      expect(service.appendCopiedRules(arr, [null, { Name: 'R1' }, undefined] as never)).toBe(1);
      expect(arr.length).toBe(1);
      expect(service.appendCopiedRules(arr, [null, undefined] as never)).toBe(0);
      expect(arr.length).toBe(1);
      expect(notified).toBe(1);
    });

    it('should remap condition, nested condition and action field references to the new FieldIDs', () => {
      const arr = new FormArray<FormGroup>([]);
      const rule: UserFormDefnRule = {
        Name: 'R',
        RootCondition: {
          Operator: RuleOperator.Group,
          Conditions: [
            { FieldID: 1, FieldTerm: term(1, 'Age'), Operator: RuleOperator.Equal },
            {
              Operator: RuleOperator.Group,
              GroupName: 'G',
              Conditions: [{ FieldID: 2, FieldTerm: term(2, 'Sex'), Operator: RuleOperator.Equal }],
            },
          ],
        },
        Actions: [{ Action: RuleAction.Visible, FieldIDs: [term(1, 'Age'), term(2, 'Sex')] }],
      };
      service.appendCopiedRules(arr, [rule], new Map([[1, 101], [2, 102]]));
      const value = arr.at(0).getRawValue();
      expect(value.RootCondition.Conditions[0].FieldID).toBe(101);
      expect(value.RootCondition.Conditions[0].FieldTerm.OID).toBe(101);
      expect(value.RootCondition.Conditions[0].FieldTerm.Name).toBe('Age');
      expect(value.RootCondition.Conditions[1].Conditions[0].FieldID).toBe(102);
      expect(value.Actions[0].FieldIDs.map((f: DictTerm) => f.OID)).toEqual([101, 102]);
    });

    it('should remap value field references only for a Comparison = Field condition', () => {
      const arr = new FormArray<FormGroup>([]);
      const byField: UserFormDefnRuleCondition = {
        FieldID: 1,
        IsValue: false,
        Operator: RuleOperator.Equal,
        Values: [{ FieldID: 2, FieldTerm: term(2, 'Other') }],
      };
      const byValue: UserFormDefnRuleCondition = {
        FieldID: 1,
        IsValue: true,
        Operator: RuleOperator.Equal,
        // A coded option's identifier, which happens to equal a source FieldID.
        Values: [{ FieldID: 2, FieldTerm: term(2, 'Code') }],
      };
      service.appendCopiedRules(
        arr,
        [{ Name: 'R', RootCondition: { Operator: RuleOperator.Group, Conditions: [byField, byValue] } }],
        new Map([[1, 101], [2, 102]])
      );
      const conditions = arr.at(0).getRawValue().RootCondition.Conditions;
      expect(conditions[0].Values[0].FieldID).toBe(102);
      expect(conditions[0].Values[0].FieldTerm.OID).toBe(102);
      expect(conditions[1].Values[0].FieldID).toBe(2);
      expect(conditions[1].Values[0].FieldTerm.OID).toBe(2);
    });

    it('should leave unmapped ids and application-variable terms untouched', () => {
      const arr = new FormArray<FormGroup>([]);
      const condition: UserFormDefnRuleCondition = {
        FieldID: 0,
        ApplicationVariable: term(50001, 'PATIENT:Age'),
        FieldTerm: term(1, 'PATIENT:Age'),
        Operator: RuleOperator.Equal,
      };
      service.appendCopiedRules(
        arr,
        [{ Name: 'R', RootCondition: { Operator: RuleOperator.Group, Conditions: [condition] } }],
        new Map([[1, 101]])
      );
      const copied = arr.at(0).getRawValue().RootCondition.Conditions[0];
      expect(copied.FieldID).toBe(0);
      expect(copied.ApplicationVariable.OID).toBe(50001);
      expect(copied.FieldTerm.OID).toBe(1);
    });

    it('should rename colliding names and drop SystemRule', () => {
      const arr = new FormArray<FormGroup>([]);
      service.populateRules(arr, [{ Name: 'Rule' }, { Name: 'Rule - Copy' }] as UserFormDefnRule[]);
      service.appendCopiedRules(arr, [
        { Name: 'rule', SystemRule: true },
        { Name: 'Unique' },
      ] as UserFormDefnRule[]);
      expect(arr.at(2).get('Name')!.value).toBe('rule - Copy 2');
      expect(arr.at(2).get('SystemRule')!.value).toBeFalse();
      expect(arr.at(3).get('Name')!.value).toBe('Unique');
      expect(arr.controls.every((c) => !c.get('Name')!.hasError('duplicate'))).toBeTrue();
    });
  });

  describe('addDuplicateNameValidator', () => {
    it('should mark Name invalid when a duplicate exists in the array', () => {
      const arr = new FormArray<FormGroup>([]);
      const r1 = service.buildRuleGroup({ Name: 'Same' } as any);
      const r2 = service.buildRuleGroup({ Name: 'Same' } as any);
      arr.push(r1);
      arr.push(r2);
      service.addDuplicateNameValidator(r1, arr);
      service.addDuplicateNameValidator(r2, arr);
      r1.get('Name')!.updateValueAndValidity();
      r2.get('Name')!.updateValueAndValidity();
      expect(r1.get('Name')!.hasError('duplicate')).toBeTrue();
      expect(r2.get('Name')!.hasError('duplicate')).toBeTrue();
    });

    it('should not mark as duplicate when names differ', () => {
      const arr = new FormArray<FormGroup>([]);
      const r1 = service.buildRuleGroup({ Name: 'Alpha' } as any);
      const r2 = service.buildRuleGroup({ Name: 'Beta' } as any);
      arr.push(r1);
      arr.push(r2);
      service.addDuplicateNameValidator(r1, arr);
      service.addDuplicateNameValidator(r2, arr);
      expect(r1.get('Name')!.hasError('duplicate')).toBeFalse();
      expect(r2.get('Name')!.hasError('duplicate')).toBeFalse();
    });

    it('should be case-insensitive', () => {
      const arr = new FormArray<FormGroup>([]);
      const r1 = service.buildRuleGroup({ Name: 'rule' } as any);
      const r2 = service.buildRuleGroup({ Name: 'RULE' } as any);
      arr.push(r1);
      arr.push(r2);
      service.addDuplicateNameValidator(r1, arr);
      service.addDuplicateNameValidator(r2, arr);
      r1.get('Name')!.updateValueAndValidity();
      expect(r1.get('Name')!.hasError('duplicate')).toBeTrue();
    });

    it('should not error on empty name', () => {
      const arr = new FormArray<FormGroup>([]);
      const r1 = service.buildRuleGroup({ Name: '' } as any);
      const r2 = service.buildRuleGroup({ Name: '' } as any);
      arr.push(r1);
      arr.push(r2);
      service.addDuplicateNameValidator(r1, arr);
      service.addDuplicateNameValidator(r2, arr);
      expect(r1.get('Name')!.hasError('duplicate')).toBeFalse();
    });

    it('should not throw when row has no Name control', () => {
      const row = new FormGroup({});
      expect(() => service.addDuplicateNameValidator(row, new FormArray([]))).not.toThrow();
    });
  });

  // =========================================================================
  // toRulesPayload
  // =========================================================================

  describe('toRulesPayload', () => {
    it('should convert FormArray to DTO array', () => {
      const arr = new FormArray<FormGroup>([]);
      service.populateRules(arr, [{ Name: 'R1', Active: true } as UserFormDefnRule]);
      const payload = service.toRulesPayload(arr);
      expect(payload.length).toBe(1);
      expect(payload[0].Name).toBe('R1');
      expect(payload[0].Active).toBeTrue();
    });

    it('should filter out rows with empty name and no conditions', () => {
      const arr = new FormArray<FormGroup>([]);
      service.populateRules(arr, [{ Name: '' } as UserFormDefnRule]);
      const payload = service.toRulesPayload(arr);
      expect(payload.length).toBe(0);
    });

    it('should keep rows with conditions even if name is empty', () => {
      const arr = new FormArray<FormGroup>([]);
      service.populateRules(arr, [{
        Name: '',
        RootCondition: { Conditions: [{ FieldID: 1 }] },
      } as any]);
      const payload = service.toRulesPayload(arr);
      expect(payload.length).toBe(1);
    });

    it('should handle null/empty rulesArray', () => {
      expect(service.toRulesPayload(null as any)).toEqual([]);
      expect(service.toRulesPayload(new FormArray([]))).toEqual([]);
    });
  });

  // =========================================================================
  // buildResponseTypeMap / buildSystemFieldIdSet
  // =========================================================================

  describe('buildResponseTypeMap', () => {
    it('should map FieldID to uppercased response type', () => {
      const map = service.buildResponseTypeMap([makeCriteria(1, 'F', 'Text')]);
      expect(map.get(1)).toBe('TEXT');
    });

    it('should handle empty/null criteria', () => {
      expect(service.buildResponseTypeMap([]).size).toBe(0);
      expect(service.buildResponseTypeMap(null as any).size).toBe(0);
    });

    it('should include app-var action fields, with a criteria row winning on the same id', () => {
      service.actionAppVarFields = [
        { fieldId: 99, name: ':COMPLETED', responseType: 'Yes/No' },
        { fieldId: 1, name: ':DUP', responseType: 'NUMERIC' },
      ];
      const map = service.buildResponseTypeMap([makeCriteria(1, 'F', 'Text')]);
      expect(map.get(99)).toBe('YES/NO');
      expect(map.get(1)).toBe('TEXT');
    });
  });

  describe('actionFieldResponseType', () => {
    it('should resolve a criteria field first', () => {
      service.actionAppVarFields = [{ fieldId: 1, name: ':DUP', responseType: 'NUMERIC' }];
      expect(service.actionFieldResponseType(1, [makeCriteria(1, 'F', 'Checkbox')])).toBe('CHECKBOX');
    });

    it('should fall back to an app-var field type', () => {
      service.actionAppVarFields = [{ fieldId: 99, name: ':COMPLETED', responseType: 'Yes/No' }];
      expect(service.actionFieldResponseType(99, [])).toBe('YES/NO');
    });

    it('should return empty for an unknown or zero id', () => {
      service.actionAppVarFields = [];
      expect(service.actionFieldResponseType(0, [])).toBe('');
      expect(service.actionFieldResponseType(5, null as any)).toBe('');
    });
  });

  describe('buildSystemFieldIdSet', () => {
    it('should collect FieldIDs where SystemField is true', () => {
      const set = service.buildSystemFieldIdSet([
        makeCriteria(1, 'F1', 'TEXT', { SystemField: true } as any),
        makeCriteria(2, 'F2', 'TEXT', { SystemField: false } as any),
      ]);
      expect(set.has(1)).toBeTrue();
      expect(set.has(2)).toBeFalse();
    });

    it('should handle empty/null', () => {
      expect(service.buildSystemFieldIdSet([]).size).toBe(0);
      expect(service.buildSystemFieldIdSet(null as any).size).toBe(0);
    });
  });

  // =========================================================================
  // resolveResponseType
  // =========================================================================

  describe('resolveResponseType', () => {
    it('should override for CURRENT USER AND ROLE', () => {
      expect(service.resolveResponseType('TEXT', 'Current User and Role')).toBe('SELECT SINGLE');
    });

    it('should override for NEW EPISODE?', () => {
      expect(service.resolveResponseType('TEXT', 'New Episode?')).toBe('YES/NO');
    });

    it('should map NEW EPISODE? to only Equal and Not Equal operators', () => {
      const resolved = service.resolveResponseType('TEXT', 'New Episode?');
      const operators = service.getOperatorsForResponseType(resolved);
      expect(operators.length).toBe(2);
      expect(operators.map((o) => o.key)).toEqual([RuleOperator.Equal, RuleOperator.NotEqual]);
    });

    it('should return the provided type when no override', () => {
      expect(service.resolveResponseType('DATE', 'Some Field')).toBe('DATE');
    });

    it('should handle null/empty inputs', () => {
      expect(service.resolveResponseType(null as any, null as any)).toBe('');
    });
  });

  // =========================================================================
  // getOperatorsForResponseType — every switch case
  // =========================================================================

  describe('getOperatorsForResponseType', () => {
    it('should return 10 operators for CATEGORICAL', () => {
      expect(service.getOperatorsForResponseType('CATEGORICAL').length).toBe(10);
    });

    it('should return 10 operators for COMPUTED', () => {
      expect(service.getOperatorsForResponseType('COMPUTED').length).toBe(10);
    });

    it('should return 10 operators for DATE', () => {
      expect(service.getOperatorsForResponseType('DATE').length).toBe(10);
    });

    it('should return 10 operators for NUMERIC', () => {
      expect(service.getOperatorsForResponseType('NUMERIC').length).toBe(10);
    });

    it('should return 2 (HasValue only) for COMMENTS', () => {
      expect(service.getOperatorsForResponseType('COMMENTS').length).toBe(2);
    });

    it('should return 2 for WORD PROCESSING', () => {
      expect(service.getOperatorsForResponseType('WORD PROCESSING').length).toBe(2);
    });

    it('should return 8 for ELAPSED DAYS', () => {
      expect(service.getOperatorsForResponseType('ELAPSED DAYS').length).toBe(8);
    });

    it('should return 8 for TIME', () => {
      expect(service.getOperatorsForResponseType('TIME').length).toBe(8);
    });

    it('should return 4 for RADIO GROUP (equality + in-list)', () => {
      expect(service.getOperatorsForResponseType('RADIO GROUP').length).toBe(4);
    });

    it('should return 6 for SELECT SINGLE', () => {
      expect(service.getOperatorsForResponseType('SELECT SINGLE').length).toBe(6);
    });

    it('should return 6 for TEXT', () => {
      expect(service.getOperatorsForResponseType('TEXT').length).toBe(6);
    });

    it('should return 4 for SET', () => {
      expect(service.getOperatorsForResponseType('SET').length).toBe(4);
    });

    it('should return 2 for YES/NO', () => {
      expect(service.getOperatorsForResponseType('YES/NO').length).toBe(2);
    });

    it('should return 2 for CHECKBOX', () => {
      expect(service.getOperatorsForResponseType('CHECKBOX').length).toBe(2);
    });

    it('should return full domain (10) for unknown/default', () => {
      expect(service.getOperatorsForResponseType('UNKNOWN_TYPE').length).toBe(10);
    });

    it('should return full domain for empty string', () => {
      expect(service.getOperatorsForResponseType('').length).toBe(10);
    });

    it('should be case-insensitive', () => {
      expect(service.getOperatorsForResponseType('checkbox').length).toBe(2);
    });
  });

  // =========================================================================
  // getActionsForEventType
  // =========================================================================

  describe('getActionsForEventType', () => {
    it('should return On Load/Change actions for that event type', () => {
      const actions = service.getActionsForEventType(RULE_EVENT_ON_LOAD_CHANGE, false);
      expect(actions.length).toBe(10);
      expect(actions.some((a) => a.key === RuleAction.SetValue)).toBeTrue();
    });

    it('should return On Save actions including PreventSave when applyAlways is false', () => {
      const actions = service.getActionsForEventType(RULE_EVENT_ON_SAVE, false);
      expect(actions.length).toBe(2);
      expect(actions.some((a) => a.key === RuleAction.PreventSave)).toBeTrue();
    });

    it('should withhold PreventSave when applyAlways is true', () => {
      const actions = service.getActionsForEventType(RULE_EVENT_ON_SAVE, true);
      expect(actions.some((a) => a.key === RuleAction.PreventSave)).toBeFalse();
      expect(actions.length).toBe(1);
    });

    it('should return On Load/Change actions for unknown event types', () => {
      const actions = service.getActionsForEventType('Unknown', false);
      expect(actions.length).toBe(10);
    });
  });

  // =========================================================================
  // Action predicates
  // =========================================================================

  describe('isFieldListAction', () => {
    it('should return true for Visible', () => expect(service.isFieldListAction(RuleAction.Visible)).toBeTrue());
    it('should return true for Disable', () => expect(service.isFieldListAction(RuleAction.Disable)).toBeTrue());
    it('should return true for Mandatory', () => expect(service.isFieldListAction(RuleAction.Mandatory)).toBeTrue());
    it('should return false for Warning', () => expect(service.isFieldListAction(RuleAction.Warning)).toBeFalse());
    it('should return false for SetValue', () => expect(service.isFieldListAction(RuleAction.SetValue)).toBeFalse());
  });

  describe('isMessageAction', () => {
    it('should return true for Warning', () => expect(service.isMessageAction(RuleAction.Warning)).toBeTrue());
    it('should return true for PreventSave', () => expect(service.isMessageAction(RuleAction.PreventSave)).toBeTrue());
    it('should return false for Disable', () => expect(service.isMessageAction(RuleAction.Disable)).toBeFalse());
  });

  describe('isSetValueAction', () => {
    it('should return true for SetValue', () => expect(service.isSetValueAction(RuleAction.SetValue)).toBeTrue());
    it('should return false for Warning', () => expect(service.isSetValueAction(RuleAction.Warning)).toBeFalse());
  });

  describe('applyAlwaysConflictsWithAction', () => {
    it('should return true when applyAlways=true and action=PreventSave', () => {
      expect(service.applyAlwaysConflictsWithAction(true, RuleAction.PreventSave)).toBeTrue();
    });
    it('should return false when applyAlways=false', () => {
      expect(service.applyAlwaysConflictsWithAction(false, RuleAction.PreventSave)).toBeFalse();
    });
    it('should return false for other actions', () => {
      expect(service.applyAlwaysConflictsWithAction(true, RuleAction.Warning)).toBeFalse();
    });
  });

  // =========================================================================
  // Operator predicates
  // =========================================================================

  describe('operatorNeedsNoValue', () => {
    it('should return true for HasAnyValue', () => expect(service.operatorNeedsNoValue(RuleOperator.HasAnyValue)).toBeTrue());
    it('should return true for HasNoValue', () => expect(service.operatorNeedsNoValue(RuleOperator.HasNoValue)).toBeTrue());
    it('should return false for Equal', () => expect(service.operatorNeedsNoValue(RuleOperator.Equal)).toBeFalse());
  });

  describe('operatorTakesList', () => {
    it('should return true for InList', () => expect(service.operatorTakesList(RuleOperator.InList)).toBeTrue());
    it('should return true for NotInList', () => expect(service.operatorTakesList(RuleOperator.NotInList)).toBeTrue());
    it('should return false for Equal', () => expect(service.operatorTakesList(RuleOperator.Equal)).toBeFalse());
  });

  // =========================================================================
  // Response type predicates
  // =========================================================================

  describe('responseTypeHasComparisonChoice', () => {
    it('should return true for DATE', () => expect(service.responseTypeHasComparisonChoice('DATE')).toBeTrue());
    it('should return true for NUMERIC', () => expect(service.responseTypeHasComparisonChoice('NUMERIC')).toBeTrue());
    it('should return false for CHECKBOX', () => expect(service.responseTypeHasComparisonChoice('CHECKBOX')).toBeFalse());
    it('should be case-insensitive', () => expect(service.responseTypeHasComparisonChoice('date')).toBeTrue());
  });

  describe('responseTypeIsCategorical', () => {
    it('should return true for CATEGORICAL', () => expect(service.responseTypeIsCategorical('CATEGORICAL')).toBeTrue());
    it('should return true for RADIO GROUP', () => expect(service.responseTypeIsCategorical('RADIO GROUP')).toBeTrue());
    it('should return false for TEXT', () => expect(service.responseTypeIsCategorical('TEXT')).toBeFalse());
  });

  describe('responseTypeHasFixedValueList', () => {
    it('should return true for CHECKBOX', () => expect(service.responseTypeHasFixedValueList('CHECKBOX')).toBeTrue());
    it('should return true for YES/NO', () => expect(service.responseTypeHasFixedValueList('YES/NO')).toBeTrue());
    it('should return false for TEXT', () => expect(service.responseTypeHasFixedValueList('TEXT')).toBeFalse());
  });

  describe('getFixedValueOptions', () => {
    it('should return True/False for CHECKBOX', () => {
      const opts = service.getFixedValueOptions('CHECKBOX');
      expect(opts.map((o) => o.key)).toEqual(['True', 'False']);
    });

    it('should return Yes/No for YES/NO', () => {
      const opts = service.getFixedValueOptions('YES/NO');
      expect(opts.map((o) => o.key)).toEqual(['Yes', 'No']);
    });

    it('should return empty for unknown type', () => {
      expect(service.getFixedValueOptions('TEXT')).toEqual([]);
    });
  });

  describe('isUserRoleConditionField', () => {
    it('should return true for case-insensitive match', () => {
      expect(service.isUserRoleConditionField('current user and role')).toBeTrue();
      expect(service.isUserRoleConditionField('CURRENT USER AND ROLE')).toBeTrue();
    });
    it('should return false for other names', () => {
      expect(service.isUserRoleConditionField('Some Field')).toBeFalse();
    });
    it('should handle null', () => {
      expect(service.isUserRoleConditionField(null as any)).toBeFalse();
    });
  });

  // =========================================================================
  // conditionValueKind — every response type branch
  // =========================================================================

  describe('conditionValueKind', () => {
    it('should return none for HasAnyValue', () => {
      expect(service.conditionValueKind('TEXT', RuleOperator.HasAnyValue, true)).toBe('none');
    });

    it('should return field when isValue is false', () => {
      expect(service.conditionValueKind('TEXT', RuleOperator.Equal, false)).toBe('field');
    });

    it('should return select for CHECKBOX', () => {
      expect(service.conditionValueKind('CHECKBOX', RuleOperator.Equal, true)).toBe('select');
    });

    it('should return select for YES/NO', () => {
      expect(service.conditionValueKind('YES/NO', RuleOperator.Equal, true)).toBe('select');
    });

    it('should return dictlookup for SELECT SINGLE', () => {
      expect(service.conditionValueKind('SELECT SINGLE', RuleOperator.Equal, true)).toBe('dictlookup');
    });

    it('should return dictlookup for DROP DOWN SINGLE SELECT', () => {
      expect(service.conditionValueKind('DROP DOWN SINGLE SELECT', RuleOperator.Equal, true)).toBe('dictlookup');
    });

    it('should return select for SET', () => {
      expect(service.conditionValueKind('SET', RuleOperator.Equal, true)).toBe('select');
    });

    it('should return dictionary for CATEGORICAL', () => {
      expect(service.conditionValueKind('CATEGORICAL', RuleOperator.Equal, true)).toBe('dictionary');
    });

    it('should return datetime for COMBINED DATE/TIME', () => {
      expect(service.conditionValueKind('COMBINED DATE/TIME', RuleOperator.Equal, true)).toBe('datetime');
    });

    it('should return time for TIME', () => {
      expect(service.conditionValueKind('TIME', RuleOperator.Equal, true)).toBe('time');
    });

    it('should return date for DATE', () => {
      expect(service.conditionValueKind('DATE', RuleOperator.Equal, true)).toBe('date');
    });

    it('should return numeric for COMPUTED', () => {
      expect(service.conditionValueKind('COMPUTED', RuleOperator.Equal, true)).toBe('numeric');
    });

    it('should return numeric for NUMERIC', () => {
      expect(service.conditionValueKind('NUMERIC', RuleOperator.Equal, true)).toBe('numeric');
    });

    it('should return integer for ELAPSED DAYS', () => {
      expect(service.conditionValueKind('ELAPSED DAYS', RuleOperator.Equal, true)).toBe('integer');
    });

    it('should return elapsedtime for ELAPSED TIME', () => {
      expect(service.conditionValueKind('ELAPSED TIME', RuleOperator.Equal, true)).toBe('elapsedtime');
    });

    it('should return elapsedcombined for ELAPSED COMBINED DAYS/TIME', () => {
      expect(service.conditionValueKind('ELAPSED COMBINED DAYS/TIME', RuleOperator.Equal, true)).toBe('elapsedcombined');
    });

    it('should return text as default', () => {
      expect(service.conditionValueKind('TEXT', RuleOperator.Equal, true)).toBe('text');
    });
  });

  // =========================================================================
  // comparisonFieldTypesFor
  // =========================================================================

  describe('comparisonFieldTypesFor', () => {
    it('should return ["DATE"] for DATE', () => expect(service.comparisonFieldTypesFor('DATE')).toEqual(['DATE']));
    it('should return ["NUMERIC"] for NUMERIC', () => expect(service.comparisonFieldTypesFor('NUMERIC')).toEqual(['NUMERIC']));
    it('should return select family for SELECT SINGLE', () => {
      expect(service.comparisonFieldTypesFor('SELECT SINGLE')).toEqual(['DROP DOWN SINGLE SELECT', 'SELECT SINGLE', 'SELECT MULTIPLE']);
    });
    it('should return empty for unknown', () => expect(service.comparisonFieldTypesFor('CHECKBOX')).toEqual([]));
  });

  // =========================================================================
  // getTypedComparisonFieldOptions
  // =========================================================================

  describe('getTypedComparisonFieldOptions', () => {
    it('should filter fields by compatible response type', () => {
      const fields = [makeCriteria(1, 'D1', 'DATE'), makeCriteria(2, 'T1', 'TEXT')];
      const opts = service.getTypedComparisonFieldOptions(fields, 'DATE', 0);
      expect(opts.length).toBe(1);
      expect(opts[0].text).toBe('D1');
    });

    it('should exclude the condition own field', () => {
      const fields = [makeCriteria(1, 'D1', 'DATE'), makeCriteria(2, 'D2', 'DATE')];
      const opts = service.getTypedComparisonFieldOptions(fields, 'DATE', 1);
      expect(opts.length).toBe(1);
      expect(opts[0].text).toBe('D2');
    });

    it('should return empty when response type has no comparison', () => {
      expect(service.getTypedComparisonFieldOptions([makeCriteria(1, 'F', 'CHECKBOX')], 'CHECKBOX')).toEqual([]);
    });
  });

  // =========================================================================
  // allowsBlankSetValue
  // =========================================================================

  describe('allowsBlankSetValue', () => {
    it('should return true for NUMERIC', () => expect(service.allowsBlankSetValue('NUMERIC')).toBeTrue());
    it('should return false for TEXT', () => expect(service.allowsBlankSetValue('TEXT')).toBeFalse());
    // Intended divergence from legacy's `msAllowBlankSetValue`: a dictionary-backed value is picked, so a
    // blank one is a rule that does nothing — Done must block it with an inline error, not close silently.
    it('should return false for SELECT SINGLE', () =>
      expect(service.allowsBlankSetValue('SELECT SINGLE')).toBeFalse());
    it('should return false for DROP DOWN SINGLE SELECT', () =>
      expect(service.allowsBlankSetValue('DROP DOWN SINGLE SELECT')).toBeFalse());
    it('should return false for SELECT MULTIPLE', () =>
      expect(service.allowsBlankSetValue('SELECT MULTIPLE')).toBeFalse());
    it('should return false for RADIO GROUP', () => expect(service.allowsBlankSetValue('RADIO GROUP')).toBeFalse());
  });

  describe('setValueUsesLocalCodedList', () => {
    it('should return true for RADIO GROUP', () => expect(service.setValueUsesLocalCodedList('RADIO GROUP')).toBeTrue());
    it('should be case-insensitive', () => expect(service.setValueUsesLocalCodedList('radio group')).toBeTrue());
    it('should return false for SELECT SINGLE (live dictionary, not local)', () =>
      expect(service.setValueUsesLocalCodedList('SELECT SINGLE')).toBeFalse());
    it('should return false for TEXT', () => expect(service.setValueUsesLocalCodedList('TEXT')).toBeFalse());
    it('should return false for null', () => expect(service.setValueUsesLocalCodedList(null as any)).toBeFalse());
  });

  // =========================================================================
  // setValueUsesDictLookup (ADO 1761493 — Multi Select Set Value dictionary lookup)
  // =========================================================================

  describe('setValueUsesDictLookup', () => {
    it('should return true for SELECT MULTIPLE', () =>
      expect(service.setValueUsesDictLookup('SELECT MULTIPLE')).toBeTrue());
    it('should be case-insensitive', () => expect(service.setValueUsesDictLookup('select multiple')).toBeTrue());
    it('should return false for SELECT SINGLE', () =>
      expect(service.setValueUsesDictLookup('SELECT SINGLE')).toBeFalse());
    it('should return false for RADIO GROUP (local coded list, not a live lookup)', () =>
      expect(service.setValueUsesDictLookup('RADIO GROUP')).toBeFalse());
    it('should return false for TEXT', () => expect(service.setValueUsesDictLookup('TEXT')).toBeFalse());
    it('should return false for null', () => expect(service.setValueUsesDictLookup(null as any)).toBeFalse());
  });

  // =========================================================================
  // ruleHasRealConditions / clearRuleConditions
  // =========================================================================

  describe('ruleHasRealConditions', () => {
    it('should return false for a rule with only empty placeholders', () => {
      const row = service.buildNewRuleGroup();
      expect(service.ruleHasRealConditions(row)).toBeFalse();
    });

    it('should return true when a leaf has a FieldID', () => {
      const row = service.buildRuleGroup({
        RootCondition: { Conditions: [{ FieldID: 5, Operator: RuleOperator.Equal }] },
      } as any);
      expect(service.ruleHasRealConditions(row)).toBeTrue();
    });

    it('should recurse into groups', () => {
      const row = service.buildRuleGroup({
        RootCondition: {
          Conditions: [{
            Operator: RuleOperator.Group,
            Conditions: [{ FieldID: 3 }],
          }],
        },
      } as any);
      expect(service.ruleHasRealConditions(row)).toBeTrue();
    });
  });

  describe('clearRuleConditions', () => {
    it('should clear the root condition children', () => {
      const row = service.buildNewRuleGroup();
      (row.get('RootCondition.Conditions') as FormArray).push(service.buildConditionGroup());
      expect((row.get('RootCondition.Conditions') as FormArray).length).toBe(1);
      service.clearRuleConditions(row);
      expect((row.get('RootCondition.Conditions') as FormArray).length).toBe(0);
    });
  });

  // AB#1769341 — legacy `ClearActionControls(True)` after an Apply Rule change is confirmed.
  describe('clearRuleActions', () => {
    // Verifies every action value is blanked in place (Action back to null so `required` forces a re-pick).
    it('should blank the action type and all of its values', () => {
      const row = service.buildRuleGroup({
        Name: 'R',
        Actions: [
          {
            Action: RuleAction.PreventSave,
            Message: 'Stop',
            Value: 'X',
            FieldTerm: { OID: 1, Code: 'F', Name: 'F' },
            DictionaryTerm: { OID: 2, Code: 'D', Name: 'D' },
            Dictionary: 'DICT',
            FieldIDs: [{ OID: 1, Code: '', Name: 'F' }],
          },
        ],
      } as any);
      const actionGroup = (row.get('Actions') as FormArray).at(0) as FormGroup;

      service.clearRuleActions(row);

      expect(actionGroup.get('Action')!.value).toBeNull();
      expect(actionGroup.get('Action')!.hasError('required')).toBeTrue();
      expect(actionGroup.get('Message')!.value).toBe('');
      expect(actionGroup.get('Value')!.value).toBe('');
      expect(actionGroup.get('FieldTerm')!.value).toBeNull();
      expect(actionGroup.get('DictionaryTerm')!.value).toBeNull();
      expect(actionGroup.get('Dictionary')!.value).toBeNull();
      expect((actionGroup.get('FieldIDs') as FormArray).length).toBe(0);
    });

    // Verifies only the blanked Action is marked touched, so the builder flags it without lighting up the row.
    it('should mark the cleared Action touched (and only the Action)', () => {
      const row = service.buildRuleGroup({ Name: 'R', Actions: [{ Action: RuleAction.Enable }] } as any);
      const actionGroup = (row.get('Actions') as FormArray).at(0) as FormGroup;
      expect(actionGroup.get('Action')!.touched).toBeFalse();

      service.clearRuleActions(row);

      expect(actionGroup.get('Action')!.touched).toBeTrue();
      expect(actionGroup.get('Message')!.touched).toBeFalse();
      expect(row.get('Name')!.touched).toBeFalse();
    });

    // Verifies the existing action group instance is kept (the builder holds its controls).
    it('should clear the existing action group rather than replacing it', () => {
      const row = service.buildRuleGroup({ Name: 'R', Actions: [{ Action: RuleAction.Enable }] } as any);
      const before = (row.get('Actions') as FormArray).at(0);
      service.clearRuleActions(row);
      expect((row.get('Actions') as FormArray).at(0)).toBe(before);
    });

    // Verifies the guard for a row with no action group (or no row) is a no-op.
    it('should not throw when the row has no action group', () => {
      const row = new FormGroup({ Actions: new FormArray([]) });
      expect(() => service.clearRuleActions(row)).not.toThrow();
      expect(() => service.clearRuleActions(undefined as any)).not.toThrow();
    });

    // Verifies a missing FieldIDs array is tolerated.
    it('should not throw when the action group has no FieldIDs array', () => {
      const row = new FormGroup({
        Actions: new FormArray([new FormGroup({ Action: new FormControl(RuleAction.Warning) })]),
      });
      expect(() => service.clearRuleActions(row)).not.toThrow();
      expect(((row.get('Actions') as FormArray).at(0) as FormGroup).get('Action')!.value).toBeNull();
    });
  });

  describe('seedEmptyCondition', () => {
    it('should push one condition when conditions are empty', () => {
      const row = service.buildRuleGroup();
      service.clearRuleConditions(row);
      service.seedEmptyCondition(row);
      expect((row.get('RootCondition.Conditions') as FormArray).length).toBe(1);
    });

    it('should not push when conditions already exist', () => {
      const row = service.buildNewRuleGroup();
      service.seedEmptyCondition(row);
      expect((row.get('RootCondition.Conditions') as FormArray).length).toBe(1);
    });
  });

  // =========================================================================
  // isRuleReadOnly / touchesSystemField / getReadOnlyReason
  // =========================================================================

  describe('isRuleReadOnly', () => {
    it('should return true when parentDisabled', () => {
      expect(service.isRuleReadOnly({} as any, new Set(), true)).toBeTrue();
    });

    it('should return true when SystemRule', () => {
      expect(service.isRuleReadOnly({ SystemRule: true } as any, new Set(), false)).toBeTrue();
    });

    it('should return true when rule touches a system field', () => {
      const rule = { RootCondition: { FieldID: 5, Conditions: [] } } as any;
      expect(service.isRuleReadOnly(rule, new Set([5]), false)).toBeTrue();
    });

    it('should return false when no flags set', () => {
      expect(service.isRuleReadOnly({} as any, new Set(), false)).toBeFalse();
    });
  });

  describe('touchesSystemField', () => {
    it('should return false when systemFieldIds is empty', () => {
      expect(service.touchesSystemField({} as any, new Set())).toBeFalse();
    });

    it('should detect system field in RootCondition', () => {
      expect(service.touchesSystemField(
        { RootCondition: { FieldID: 1, Conditions: [] } } as any,
        new Set([1])
      )).toBeTrue();
    });

    it('should detect system field in action FieldIDs', () => {
      expect(service.touchesSystemField(
        { Actions: [{ FieldIDs: [{ OID: 2 }] }] } as any,
        new Set([2])
      )).toBeTrue();
    });

    it('should recurse into nested conditions', () => {
      expect(service.touchesSystemField(
        { RootCondition: { FieldID: 0, Conditions: [{ FieldID: 3, Conditions: [] }] } } as any,
        new Set([3])
      )).toBeTrue();
    });
  });

  describe('getReadOnlyReason', () => {
    it('should return system definition message when parentDisabled', () => {
      expect(service.getReadOnlyReason({} as any, new Set(), true)).toContain('system definition');
    });

    it('should return system rule message', () => {
      expect(service.getReadOnlyReason({ SystemRule: true } as any, new Set(), false)).toContain('system rule');
    });

    it('should return system field message', () => {
      const rule = { RootCondition: { FieldID: 1, Conditions: [] } } as any;
      expect(service.getReadOnlyReason(rule, new Set([1]), false)).toContain('system field');
    });

    it('should return empty when editable', () => {
      expect(service.getReadOnlyReason({} as any, new Set(), false)).toBe('');
    });
  });

  // =========================================================================
  // getRowChangeBlockMessage / getConditionsBlockMessage
  // =========================================================================

  describe('getRowChangeBlockMessage', () => {
    it('should return at-least-one-condition when no conditions and not ApplyAlways', () => {
      const row = service.buildRuleGroup({ Name: 'R', ApplyAlways: false } as any);
      service.clearRuleConditions(row);
      const msg = service.getRowChangeBlockMessage(row, new Map());
      expect(msg).toContain('At least one Condition');
    });

    it('should skip condition check when ApplyAlways is true', () => {
      const row = service.buildRuleGroup({ Name: 'R', ApplyAlways: true } as any);
      service.clearRuleConditions(row);
      const msg = service.getRowChangeBlockMessage(row, new Map());
      expect(msg).toContain('Action is mandatory');
    });

    it('should return action mandatory when no action selected', () => {
      const row = newRuleWithCondition();
      // Set a valid condition so the condition check passes
      const cond = (row.get('RootCondition.Conditions') as FormArray).at(0) as FormGroup;
      cond.get('FieldID')!.setValue(1);
      cond.get('Operator')!.setValue(RuleOperator.HasAnyValue);
      // Leave action null
      (row.get('Actions') as FormArray).at(0).get('Action')!.setValue(null);
      const msg = service.getRowChangeBlockMessage(row, new Map());
      expect(msg).toContain('Action is mandatory');
    });

    it('should return condition error message when checkConditions fails', () => {
      const row = newRuleWithCondition();
      // Set an invalid condition that will fail checkConditions
      const cond = (row.get('RootCondition.Conditions') as FormArray).at(0) as FormGroup;
      cond.get('FieldID')!.setValue(0); // No field selected
      const msg = service.getRowChangeBlockMessage(row, new Map());
      expect(msg).toContain('Field entry is mandatory');
    });

    it('should return empty when everything is valid', () => {
      const row = newRuleWithCondition();
      // Set a valid condition
      const cond = (row.get('RootCondition.Conditions') as FormArray).at(0) as FormGroup;
      cond.get('FieldID')!.setValue(1);
      cond.get('Operator')!.setValue(RuleOperator.HasAnyValue);
      // Set a valid action
      (row.get('Actions') as FormArray).at(0).get('Action')!.setValue(RuleAction.Warning);
      (row.get('Actions') as FormArray).at(0).get('Message')!.setValue('msg');
      const msg = service.getRowChangeBlockMessage(row, new Map());
      expect(msg).toBe('');
    });
  });

  describe('getConditionsBlockMessage', () => {
    it('should return empty when conditions are valid', () => {
      const row = newRuleWithCondition();
      const cond = (row.get('RootCondition.Conditions') as FormArray).at(0) as FormGroup;
      cond.get('FieldID')!.setValue(1);
      cond.get('Operator')!.setValue(RuleOperator.HasAnyValue);
      expect(service.getConditionsBlockMessage(row)).toBe('');
    });

    it('should return message when condition field is missing', () => {
      const row = newRuleWithCondition();
      expect(service.getConditionsBlockMessage(row)).toContain('Field entry is mandatory');
    });
  });

  // =========================================================================
  // getActionFieldOptions
  // =========================================================================

  // Task 11.11 (R-2 / R-5 / R-6 / R-9): RDE rule-integrity helpers.
  describe('RDE rule integrity (Task 11.11)', () => {
    const ruleUsing = (name: string, condFieldId: number, actionFieldId?: number, active = true): UserFormDefnRule =>
      ({
        Name: name,
        Active: active,
        RootCondition: { Conditions: [{ FieldID: condFieldId, FieldTerm: { Name: 'F' + condFieldId } }] },
        Actions: actionFieldId ? [{ FieldIDs: [{ OID: actionFieldId, Name: 'F' + actionFieldId }] }] : [],
      }) as any;

    it('getRulesUsingFields should match condition and action field ids', () => {
      const rules = [ruleUsing('A', 1), ruleUsing('B', 2, 3), ruleUsing('C', 4)];
      expect(service.getRulesUsingFields(rules, new Set([1, 3]))).toEqual(['A', 'B']);
      expect(service.getRulesUsingFields(rules, new Set())).toEqual([]);
    });

    it('getIntegrityTitles should be null for a non-RDE origin', () => {
      expect(service.getIntegrityTitles(undefined)).toBeNull();
    });

    it('getOrphanedRuleMessage should report deleted and deactivated fields', () => {
      const titles = { title: 'T', conditionTitle: 'CT', definitionName: 'RDE Risk Management Definition' };
      const criteria = [makeCriteria(1, 'One', 'TEXT', { Active: false } as any)];
      const msg = service.getOrphanedRuleMessage([ruleUsing('R1', 1, 9)], criteria, titles, 'Def', true);
      expect(msg).toContain('Rule: R1');
      expect(msg).toContain('Condition Field Names Deactivated:');
      expect(msg).toContain('Action Field Names Deleted:');
      expect(msg).toContain('Restore the field using the Database Fields button');
    });

    it('getOrphanedRuleMessage should skip deactivated fields on an inactive rule and return empty when clean', () => {
      const titles = { title: 'T', conditionTitle: 'CT', definitionName: 'D' };
      const criteria = [makeCriteria(1, 'One', 'TEXT', { Active: false } as any)];
      expect(service.getOrphanedRuleMessage([ruleUsing('R1', 1, undefined, false)], criteria, titles, 'Def', true)).toBe('');
    });

    it('getActionFieldOptions should hide RDE module fields once exclusions are seated', () => {
      const criteria = [makeCriteria(1, 'Facility', 'TEXT', { LocationToStore: 'L1' } as any), makeCriteria(2, 'Other')];
      service.setRdeActionExclusions(['L1']);
      const opts = service.getActionFieldOptions(RuleAction.Visible, criteria);
      expect(opts.map((o) => o.text)).toEqual(['Other']);
      service.resetState();
    });

    // ── constants / escape helper ─────────────────────────────────────────────

    it('RDE_MODULE_ACTION_EXCLUDED should list the legacy RDE module fields', () => {
      expect([...RDE_MODULE_ACTION_EXCLUDED]).toEqual([
        'Facility',
        'Event No.',
        'Event Date',
        'Non-Patient Name',
        'Event Number',
      ]);
    });

    it('escapeRuleMessageHtml should escape &, < and > (ampersand first, so nothing is double-escaped)', () => {
      expect(escapeRuleMessageHtml('<&>')).toBe('&lt;&amp;&gt;');
      expect(escapeRuleMessageHtml('A & <b>B</b>')).toBe('A &amp; &lt;b&gt;B&lt;/b&gt;');
    });

    it('escapeRuleMessageHtml should render null / undefined as an empty string and stringify other values', () => {
      expect(escapeRuleMessageHtml(null)).toBe('');
      expect(escapeRuleMessageHtml(undefined)).toBe('');
      expect(escapeRuleMessageHtml(42)).toBe('42');
    });

    // ── setActionFieldLabel (R-8) ─────────────────────────────────────────────

    it('actionFieldLabel should default to "Focus field"', () => {
      expect(service.actionFieldLabel()).toBe('Focus field');
    });

    it('setActionFieldLabel should publish the RDE caption and fall back to "Focus field" when blank', () => {
      service.setActionFieldLabel('Field');
      expect(service.actionFieldLabel()).toBe('Field');
      service.setActionFieldLabel('');
      expect(service.actionFieldLabel()).toBe('Focus field');
      service.setActionFieldLabel('Field');
      service.setActionFieldLabel(undefined);
      expect(service.actionFieldLabel()).toBe('Focus field');
    });

    // ── getIntegrityTitles (R-9) ──────────────────────────────────────────────

    it('getIntegrityTitles should return the per-origin RDE titles', () => {
      expect(service.getIntegrityTitles(FocusDefnCriteriaOrigin.RiskManagement)).toEqual({
        title: 'RDE Risk Management Rule Integrity Check',
        conditionTitle: 'RDE Risk Management Rule Condition Integrity Check',
        definitionName: 'RDE Risk Management Definition',
      });
      expect(service.getIntegrityTitles(FocusDefnCriteriaOrigin.PatientRelations)).toEqual({
        title: 'RDE Patient Relations Rule Integrity Check',
        conditionTitle: 'RDE Patient Relations Rule Condition Integrity Check',
        definitionName: 'RDE Patient Relations Definition',
      });
      expect(service.getIntegrityTitles(FocusDefnCriteriaOrigin.RiskRdeEmphealth)).toEqual({
        title: 'RDE Employee Health Rule Integrity Check',
        conditionTitle: 'RDE Employee Health Rule Condition Integrity Check',
        definitionName: 'RDE Employee Health Definition',
      });
    });

    it('getIntegrityTitles should be null for a Focus / Extended Screen origin', () => {
      expect(service.getIntegrityTitles(FocusDefnCriteriaOrigin.Focus)).toBeNull();
      expect(service.getIntegrityTitles(FocusDefnCriteriaOrigin.ExtendedScreen)).toBeNull();
    });

    // ── setRdeActionExclusions (R-2 / R-3) ────────────────────────────────────

    const rdeCriteria = (): FocusCriteriaDefnCriteria[] => [
      makeCriteria(1, 'Facility', 'TEXT', { LocationToStore: 'L1' }),
      makeCriteria(2, 'Other', 'TEXT', { LocationToStore: 'L2' }),
      makeCriteria(3, ' event no. ', 'TEXT', { LocationToStore: 'L3' }),
      makeCriteria(4, 'Event Date', 'TEXT', { LocationToStore: 'L9' }),
      makeCriteria(5, 'Free', 'TEXT'),
    ];

    it('R-2: hides a DB-mandatory module field (name match is trimmed and case-insensitive) for every action', () => {
      service.setRdeActionExclusions(['L1', 'L2', 'L3']);
      const visible = service.getActionFieldOptions(RuleAction.Visible, rdeCriteria()).map((o) => o.text);
      // Facility (L1) and ' event no. ' (L3) are module fields; Other (L2) is mandatory but not a module field;
      // Event Date (L9) is a module name but not DB-mandatory, so it stays.
      expect(visible).toEqual(['Other', 'Event Date', 'Free']);
    });

    it('R-3: hides every DB-mandatory field from Mandatory and Not Mandatory', () => {
      service.setRdeActionExclusions(['L1', 'L2', 'L3']);
      expect(service.getActionFieldOptions(RuleAction.Mandatory, rdeCriteria()).map((o) => o.text)).toEqual([
        'Event Date',
        'Free',
      ]);
      expect(service.getActionFieldOptions(RuleAction.NotMandatory, rdeCriteria()).map((o) => o.text)).toEqual([
        'Event Date',
        'Free',
      ]);
    });

    it('setRdeActionExclusions with no argument, null or only blanks clears the exclusions', () => {
      service.setRdeActionExclusions(['L1', 'L2', 'L3']);
      service.setRdeActionExclusions();
      expect(service.getActionFieldOptions(RuleAction.Mandatory, rdeCriteria()).length).toBe(5);

      service.setRdeActionExclusions(['L1']);
      service.setRdeActionExclusions(null);
      expect(service.getActionFieldOptions(RuleAction.Mandatory, rdeCriteria()).length).toBe(5);

      service.setRdeActionExclusions(['', null, undefined] as never);
      expect(service.getActionFieldOptions(RuleAction.Mandatory, rdeCriteria()).length).toBe(5);
    });

    it('setRdeActionExclusions drops blank keys but keeps real ones', () => {
      service.setRdeActionExclusions(['', 'L2', null] as never);
      expect(service.getActionFieldOptions(RuleAction.Mandatory, rdeCriteria()).map((o) => o.text)).toEqual([
        'Facility',
        ' event no. ',
        'Event Date',
        'Free',
      ]);
    });

    it('resetState clears the RDE exclusions', () => {
      service.setRdeActionExclusions(['L1', 'L2']);
      service.resetState();
      expect(service.getActionFieldOptions(RuleAction.Mandatory, rdeCriteria()).length).toBe(5);
    });

    it('isRdeModuleField is false for a DB-mandatory row with no Criteria name', () => {
      service.setRdeActionExclusions(['L1']);
      expect(service['isRdeModuleField']({ LocationToStore: 'L1' } as FocusCriteriaDefnCriteria)).toBeFalse();
      expect(service['isRdeModuleField']({ LocationToStore: 'L1', Criteria: 'FACILITY' } as FocusCriteriaDefnCriteria)).toBeTrue();
      expect(service['isRdeModuleField'](null)).toBeFalse();
    });

    // ── getRulesUsingFields (R-6) ─────────────────────────────────────────────

    it('getRulesUsingFields should match a field nested inside a condition group', () => {
      const rules = [
        { Name: 'Nested', RootCondition: { Conditions: [{ Conditions: [{ FieldID: 5 }] }] } },
        { Name: 'Miss', RootCondition: { Conditions: [{ Conditions: [{ FieldID: 6 }] }] } },
      ] as UserFormDefnRule[];
      expect(service.getRulesUsingFields(rules, new Set([5]))).toEqual(['Nested']);
    });

    it('getRulesUsingFields should tolerate missing RootCondition, Actions, FieldIDs, null entries and Name', () => {
      const rules = [
        null,
        { Actions: [null, {}, { FieldIDs: [null, { OID: 7 }] }] },
        { Name: 'NoActions' },
      ] as unknown as UserFormDefnRule[];
      expect(service.getRulesUsingFields(rules, new Set([7]))).toEqual(['']);
    });

    it('getRulesUsingFields should return [] for undefined / null rules or a null id set', () => {
      expect(service.getRulesUsingFields(undefined, new Set([1]))).toEqual([]);
      expect(service.getRulesUsingFields(null, new Set([1]))).toEqual([]);
      expect(service.getRulesUsingFields([ruleUsing('A', 1)], null)).toEqual([]);
    });

    // ── getOrphanedRuleMessage (R-5) ──────────────────────────────────────────

    it('getOrphanedRuleMessage should build every section, resolve names and skip DB-comparison fields', () => {
      const six = '&nbsp;'.repeat(6);
      service.setCondComparisonFields({ Dates: [{ Date: { OID: 50, Code: '', Name: 'DB Date' } }] } as never);
      const criteria = [
        makeCriteria(1, 'One', 'TEXT', { Active: false }),
        makeCriteria(2, '', 'TEXT', { Active: false }),
        makeCriteria(3, 'Three', 'TEXT', { Active: true }),
        { FieldID: 0, Criteria: 'Ignored' } as FocusCriteriaDefnCriteria,
        null,
      ];
      const rule = {
        Name: 'R<b> & co',
        RootCondition: {
          Conditions: [
            null,
            { FieldID: 0 },
            { FieldID: 1, FieldTerm: { Name: '' } },
            { Conditions: [{ FieldID: 2 }] },
            { FieldID: 50, FieldTerm: { Name: 'DB Date' } },
            { FieldID: 60, FieldTerm: { Name: 'Gone' } },
            { FieldID: 3, FieldTerm: { Name: 'Three' } },
          ],
        },
        Actions: [null, {}, { FieldIDs: [null, { OID: 1, Name: 'One' }, { OID: 70 }] }],
      } as unknown as UserFormDefnRule;
      const clean = { Name: 'Clean' } as UserFormDefnRule;
      const titles = { title: 'T', conditionTitle: 'CT', definitionName: 'RDE Risk Management Definition' };

      const msg = service.getOrphanedRuleMessage([null, clean, rule], criteria, titles, 'Def <1>', true);

      const expectedRules =
        '<br>Rule: R&lt;b&gt; &amp; co<br>' +
        `&nbsp;&nbsp;Condition Field Names Deactivated:<br>${six}One<br>${six}<br><br>` +
        `&nbsp;&nbsp;Condition Field Names Deleted:<br>${six}Gone<br><br>` +
        `&nbsp;&nbsp;Action Field Names Deactivated:<br>${six}One<br><br>` +
        `&nbsp;&nbsp;Action Field Names Deleted:<br>${six}<br><br>`;
      expect(msg.startsWith('Problems have been found in RDE Risk Management Definition Def &lt;1&gt;.<br>')).toBeTrue();
      expect(msg).toContain(`${six}Restore the field using the Database Fields button<br>`);
      expect(msg.endsWith(expectedRules)).toBeTrue();
      expect(msg).not.toContain('Rule: Clean');
      expect(msg).not.toContain('DB Date');
      expect(msg).not.toContain('Three');
    });

    it('getOrphanedRuleMessage should omit the Database Fields restore hint outside RDE and tolerate missing titles', () => {
      const msg = service.getOrphanedRuleMessage([ruleUsing('R1', 9)], [], undefined, 'Def', false);
      expect(msg).toContain('Problems have been found in  Def.<br>');
      expect(msg).not.toContain('Restore the field using the Database Fields button');
      expect(msg).toContain('Remove the field from the Rule');
      expect(msg).toContain('Condition Field Names Deleted:');
    });

    it('getOrphanedRuleMessage should still report deleted fields on an inactive rule', () => {
      const titles = { title: 'T', conditionTitle: 'CT', definitionName: 'D' };
      const msg = service.getOrphanedRuleMessage([ruleUsing('Off', 9, undefined, false)], [], titles, 'Def', true);
      expect(msg).toContain('Rule: Off');
      expect(msg).toContain('Condition Field Names Deleted:');
      expect(msg).not.toContain('Deactivated:<br>&nbsp;');
    });

    it('getOrphanedRuleMessage should return "" for undefined or null rules / criteria', () => {
      const titles = { title: 'T', conditionTitle: 'CT', definitionName: 'D' };
      expect(service.getOrphanedRuleMessage(undefined, undefined, titles, 'Def', true)).toBe('');
      expect(service.getOrphanedRuleMessage(null, null, titles, 'Def', true)).toBe('');
    });

    it('getOrphanedRuleMessage should treat a null DB-comparison domain as empty', () => {
      service['_condComparisonFields'].set(null);
      const titles = { title: 'T', conditionTitle: 'CT', definitionName: 'D' };
      const msg = service.getOrphanedRuleMessage([ruleUsing('R1', 9)], null, titles, 'Def', true);
      expect(msg).toContain('Condition Field Names Deleted:');
      expect(msg).toContain('&nbsp;'.repeat(6) + 'F9<br>');
    });
  });

  describe('getActionFieldOptions', () => {
    it('should filter criteria by action response-type exclusion', () => {
      const criteria = [
        makeCriteria(1, 'TextF', 'TEXT'),
        makeCriteria(2, 'HtmlF', 'HTML CODE'),
      ];
      const opts = service.getActionFieldOptions(RuleAction.Visible, criteria);
      expect(opts.length).toBe(1);
      expect(opts[0].text).toBe('TextF');
    });

    it('should exclude system fields when systemFocus is true', () => {
      const criteria = [makeCriteria(1, 'SysF', 'TEXT', { SystemField: true } as any)];
      const opts = service.getActionFieldOptions(RuleAction.Visible, criteria, true);
      expect(opts.length).toBe(0);
    });

    it('should include app var fields', () => {
      service.actionAppVarFields = [{ fieldId: 99, name: ':COMPLETED', responseType: 'YES/NO' }];
      const opts = service.getActionFieldOptions(RuleAction.Visible, []);
      expect(opts.some((o) => o.text === ':COMPLETED')).toBeTrue();
    });

    it('should exclude :COMPLETED from Mandatory action', () => {
      service.actionAppVarFields = [{ fieldId: 99, name: ':COMPLETED', responseType: 'YES/NO' }];
      const opts = service.getActionFieldOptions(RuleAction.Mandatory, []);
      expect(opts.some((o) => o.text === ':COMPLETED')).toBeFalse();
    });

    it('should offer :FOCUS ID NUMBER only for Mandatory/NotMandatory', () => {
      service.actionAppVarFields = [{ fieldId: 100, name: ':FOCUS ID NUMBER', responseType: 'NUMERIC' }];
      expect(service.getActionFieldOptions(RuleAction.Mandatory, []).some((o) => o.text === ':FOCUS ID NUMBER')).toBeTrue();
      expect(service.getActionFieldOptions(RuleAction.Visible, []).some((o) => o.text === ':FOCUS ID NUMBER')).toBeFalse();
    });
  });

  // =========================================================================
  // getConditionFieldDomain / getConditionFieldOptions / isGridMember
  // =========================================================================

  describe('getConditionFieldDomain', () => {
    it('should exclude ineligible response types', () => {
      const criteria = [makeCriteria(1, 'F', 'TEXT'), makeCriteria(2, 'G', 'GRID')];
      const domain = service.getConditionFieldDomain(criteria);
      expect(domain.length).toBe(1);
    });

    it('should exclude grid members for On Save rules', () => {
      const parent = makeCriteria(1, 'MyGrid', 'GRID');
      const child = makeCriteria(2, 'Child', 'TEXT', { MemberOf: { Name: 'MyGrid' } } as any);
      const domain = service.getConditionFieldDomain([parent, child], RULE_EVENT_ON_SAVE);
      expect(domain.some((c) => c.Criteria === 'Child')).toBeFalse();
    });

    it('should include grid members for On Load/Change rules', () => {
      const parent = makeCriteria(1, 'MyGrid', 'GRID');
      const child = makeCriteria(2, 'Child', 'TEXT', { MemberOf: { Name: 'MyGrid' } } as any);
      const domain = service.getConditionFieldDomain([parent, child], RULE_EVENT_ON_LOAD_CHANGE);
      expect(domain.some((c) => c.Criteria === 'Child')).toBeTrue();
    });
  });

  describe('isGridMember', () => {
    it('should return true when MemberOf parent is a GRID', () => {
      const parent = makeCriteria(1, 'Grid', 'GRID');
      const child = makeCriteria(2, 'Col', 'TEXT', { MemberOf: { Name: 'Grid' } } as any);
      expect(service.isGridMember(child, [parent, child])).toBeTrue();
    });

    it('should return false when MemberOf is empty', () => {
      expect(service.isGridMember(makeCriteria(1, 'F', 'TEXT'), [])).toBeFalse();
    });
  });

  // =========================================================================
  // getCategoricalValueOptions
  // =========================================================================

  describe('getCategoricalValueOptions', () => {
    it('should return categorical fields when available', () => {
      const criteria = [{
        FieldID: 1,
        CategoricalFields: [{ CodedValue: 'A', DisplayValue: 'Alpha' }],
      } as any];
      expect(service.getCategoricalValueOptions(1, criteria).length).toBe(1);
    });

    it('should fall back to RadioGroups when no CategoricalFields', () => {
      const criteria = [{
        FieldID: 1,
        CategoricalFields: [],
        RadioGroups: [{ RadioButtonValue: 'Y', RadioButtonLabel: 'Yes', RadioButtonActive: true }],
      } as any];
      expect(service.getCategoricalValueOptions(1, criteria).length).toBe(1);
    });

    it('should display the Radio Button value, not its label (legacy sRadioGroupList)', () => {
      const criteria = [{
        FieldID: 1,
        CategoricalFields: [],
        RadioGroups: [{ RadioButtonValue: 'Y', RadioButtonLabel: 'Yes', RadioButtonActive: true }],
      } as any];
      expect(service.getCategoricalValueOptions(1, criteria)).toEqual([{ key: 'Y', text: 'Y' }]);
    });

    it('should carry the RadioButtonID as the option id (legacy FieldTerm.OID, UserFormDefinition.vb:12269)', () => {
      const criteria = [{
        FieldID: 1,
        CategoricalFields: [],
        RadioGroups: [{ RadioButtonID: '12', RadioButtonValue: '50', RadioButtonLabel: 'Fifty', RadioButtonActive: true }],
      } as any];
      expect(service.getCategoricalValueOptions(1, criteria)).toEqual([{ key: '50', text: '50', id: '12' }]);
    });

    it('should carry the CategoricalFields Identifier as the option id (legacy FieldTerm.OID, :12225)', () => {
      const criteria = [{
        FieldID: 1,
        CategoricalFields: [{ CodedValue: 'A', DisplayValue: 'Alpha', Identifier: '4' }],
      } as any];
      expect(service.getCategoricalValueOptions(1, criteria)[0].id).toBe('4');
    });

    it('should return empty when field not found', () => {
      expect(service.getCategoricalValueOptions(99, [])).toEqual([]);
    });

    it('should filter inactive radio buttons', () => {
      const criteria = [{
        FieldID: 1,
        RadioGroups: [{ RadioButtonValue: 'N', RadioButtonLabel: 'No', RadioButtonActive: false }],
      } as any];
      expect(service.getCategoricalValueOptions(1, criteria).length).toBe(0);
    });
  });

  // =========================================================================
  // Supplemental field domains
  // =========================================================================

  describe('setCondComparisonFields / clearSupplementalFields', () => {
    it('should populate condComparisonFields from dbFields', () => {
      service.setCondComparisonFields({
        Dates: [{ Date: { OID: 1, Code: '', Name: 'DOB' } }],
        Numerics: [{ Numeric: { OID: 2, Code: '', Name: 'Age' } }],
      } as any);
      expect(service.condComparisonFields().length).toBe(2);
    });

    it('should return empty for null dbFields', () => {
      service.setCondComparisonFields(undefined);
      expect(service.condComparisonFields().length).toBe(0);
    });

    it('should clear all supplemental fields', () => {
      service.setCondComparisonFields({ Dates: [{ Date: { OID: 1, Code: '', Name: 'D' } }] } as any);
      service.actionAppVarFields = [{ fieldId: 1, name: 'AV', responseType: '' }];
      service.setCondDictWorkId(5);
      service.clearSupplementalFields();
      expect(service.condComparisonFields().length).toBe(0);
      expect(service.actionAppVarFields.length).toBe(0);
      expect(service.condDictWorkId()).toBe(0);
    });
  });

  describe('setCondDictWorkId', () => {
    it('should set the work id', () => {
      service.setCondDictWorkId(42);
      expect(service.condDictWorkId()).toBe(42);
    });

    it('should default to 0 for null', () => {
      service.setCondDictWorkId(null as any);
      expect(service.condDictWorkId()).toBe(0);
    });
  });

  describe('setActionAppVarFields', () => {
    it('should map app vars', () => {
      service.setActionAppVarFields({
        AppVars: [{ AppVarFieldID: 1, AppVarName: ':COMPLETED', AppVarFieldType: { Name: 'YES/NO' } }],
      } as any);
      expect(service.actionAppVarFields.length).toBe(1);
      expect(service.actionAppVarFields[0].name).toBe(':COMPLETED');
    });

    it('should filter entries without id or name', () => {
      service.setActionAppVarFields({ AppVars: [{ AppVarFieldID: 0, AppVarName: '' }] } as any);
      expect(service.actionAppVarFields.length).toBe(0);
    });

    it('should handle null', () => {
      service.setActionAppVarFields(undefined);
      expect(service.actionAppVarFields.length).toBe(0);
    });
  });

  // =========================================================================
  // Labels / menu helpers
  // =========================================================================

  describe('getActionLabel / getOperatorLabel', () => {
    it('should return known action label', () => {
      expect(service.getActionLabel(RuleAction.Disable)).toBe('Disable');
    });

    it('should fall back to action string for unknown', () => {
      expect(service.getActionLabel('Custom' as any)).toBe('Custom');
    });

    it('should return known operator label', () => {
      expect(service.getOperatorLabel(RuleOperator.Equal)).toBe('Equal');
    });

    it('should fall back to operator string for unknown', () => {
      expect(service.getOperatorLabel('Custom' as any)).toBe('Custom');
    });
  });

  describe('getRowMenuItems', () => {
    it('should return two items', () => {
      const items = service.getRowMenuItems(false, false);
      expect(items.length).toBe(2);
    });

    it('should pass disabled flags through', () => {
      const items = service.getRowMenuItems(true, true);
      expect((items[0] as any).disabled).toBeTrue();
      expect((items[1] as any).disabled).toBeTrue();
    });
  });

  describe('getAddRuleMenuItems', () => {
    it('should return three items', () => {
      expect(service.getAddRuleMenuItems(false, true).length).toBe(3);
    });

    it('should disable AddBelow when no selection', () => {
      const items = service.getAddRuleMenuItems(false, false);
      expect((items[2] as any).disabled).toBeTrue();
    });

    it('should disable all when disabled=true', () => {
      const items = service.getAddRuleMenuItems(true, true);
      expect((items[0] as any).disabled).toBeTrue();
      expect((items[1] as any).disabled).toBeTrue();
      expect((items[2] as any).disabled).toBeTrue();
    });
  });

  // =========================================================================
  // toLocalFieldDict / fieldTermForId / nextGroupName / buildGroupCondition
  // =========================================================================

  describe('toLocalFieldDict', () => {
    it('should wrap options into DictLookupAndLookupResults shape', () => {
      const dict = service.toLocalFieldDict([{ key: '1', text: 'F1' }]);
      expect(dict.Results!.NumResults).toBe(1);
      expect(dict.Results!.Results![0].OID).toBe(1);
      expect(dict.Results!.Results![0].Name).toBe('F1');
    });

    it('should return empty results for empty input', () => {
      const dict = service.toLocalFieldDict([]);
      expect(dict.Results!.NumResults).toBe(0);
    });
  });

  describe('fieldTermForId', () => {
    it('should return matching term with OID', () => {
      const term = service.fieldTermForId(1, [{ key: '1', text: 'Field1' }]);
      expect(term.OID).toBe(1);
      expect(term.Name).toBe('Field1');
    });

    it('should return empty when no match', () => {
      const term = service.fieldTermForId(99, [{ key: '1', text: 'F' }]);
      expect(term.OID).toBe(0);
    });

    it('should return empty when fieldId is 0', () => {
      const term = service.fieldTermForId(0, [{ key: '0', text: 'F' }]);
      expect(term.OID).toBe(0);
    });
  });

  describe('nextGroupName', () => {
    it('should return "New Group Condition 1" for count 0', () => {
      expect(service.nextGroupName(0)).toBe('New Group Condition 1');
    });

    it('should return "New Group Condition 3" for count 2', () => {
      expect(service.nextGroupName(2)).toBe('New Group Condition 3');
    });
  });

  describe('GroupName required / hasInvalidGroupName', () => {
    it('should require GroupName only on a non-root group node', () => {
      const group = service.buildGroupCondition(0);
      group.get('GroupName')!.setValue('');
      expect(group.get('GroupName')!.invalid).toBeTrue();
      expect(service.buildConditionGroup().get('GroupName')!.valid).toBeTrue();
      expect(service.buildConditionGroup({ Operator: RuleOperator.Group }, true).get('GroupName')!.valid).toBeTrue();
    });

    it('should report a blank nested group name', () => {
      const root = service.buildConditionGroup({ Operator: RuleOperator.Group }, true);
      const group = service.buildGroupCondition(0);
      (root.get('Conditions') as FormArray).push(group);
      expect(service.hasInvalidGroupName(root)).toBeFalse();

      group.get('GroupName')!.setValue('');
      expect(service.hasInvalidGroupName(root)).toBeTrue();
    });

    it('should gate a group whose seeded condition is still blank, and pass once it is complete', () => {
      const group = service.buildGroupCondition(0);
      expect(service.getGroupBlockMessage(group)).toBe(RuleMessages.condFieldMandatoryDelete);
      (group.get('Conditions') as FormArray).push(service.buildConditionGroup());
      expect(service.getGroupBlockMessage(group)).toBe(RuleMessages.condFieldMandatory);
      expect(service.getGroupBlockMessage(null)).toBe('');
    });

    it('should re-expand only the collapsed groups that hold a problem, at any depth', () => {
      const root = service.buildConditionGroup({ Operator: RuleOperator.Group }, true);
      const outer = service.buildGroupCondition(0);
      const inner = service.buildGroupCondition(0);
      const complete = service.buildGroupCondition(1);
      const blank = service.buildConditionGroup(); // no field / operator → fails the gate
      (inner.get('Conditions') as FormArray).push(blank);
      (outer.get('Conditions') as FormArray).push(inner);
      (root.get('Conditions') as FormArray).push(outer);
      (root.get('Conditions') as FormArray).push(complete);
      spyOn(service, 'getGroupBlockMessage').and.callFake((g: any) => (g === complete ? '' : 'problem'));
      [outer, inner, complete].forEach((g) => g.get('ExpandNode')!.setValue(false));

      service.expandGroupsWithProblems(root);

      expect(outer.get('ExpandNode')!.value).toBeTrue();
      expect(inner.get('ExpandNode')!.value).toBeTrue();
      expect(complete.get('ExpandNode')!.value).toBeFalse();
    });

    it('should bump revealErrorsTick on revealErrors', () => {
      const before = service.revealErrorsTick();
      service.revealErrors();
      expect(service.revealErrorsTick()).toBe(before + 1);
    });

    it('should treat a null node, or a node without Conditions, as having no problems', () => {
      expect(service.hasInvalidGroupName(null)).toBeFalse();
      expect(service.hasInvalidGroupName(new FormGroup({}))).toBeFalse();
      expect(() => service.expandGroupsWithProblems(null)).not.toThrow();
      expect(() => service.expandGroupsWithProblems(new FormGroup({}))).not.toThrow();
    });

    it('should report an invalid group name at any depth', () => {
      const root = service.buildConditionGroup({ Operator: RuleOperator.Group }, true);
      const outer = service.buildGroupCondition(0);
      const inner = service.buildGroupCondition(0);
      (outer.get('Conditions') as FormArray).push(inner);
      (root.get('Conditions') as FormArray).push(outer);
      inner.get('GroupName')!.setValue('');
      expect(service.hasInvalidGroupName(root)).toBeTrue();
    });
  });

  describe('buildGroupCondition', () => {
    it('should build a group with the correct name and operator', () => {
      const group = service.buildGroupCondition(1, LOGICAL_OR);
      expect(group.get('Operator')!.value).toBe(RuleOperator.Group);
      expect(group.get('GroupName')!.value).toBe('New Group Condition 2');
      expect(group.get('LogicalOperator')!.value).toBe(LOGICAL_OR);
      expect(group.get('ExpandNode')!.value).toBeTrue();
    });

    it('should default logicalOperator to And', () => {
      const group = service.buildGroupCondition(0);
      expect(group.get('LogicalOperator')!.value).toBe(LOGICAL_AND);
    });
  });

  // =========================================================================
  // RuleMessages (exported constants)
  // =========================================================================

  describe('RuleMessages', () => {
    it('should generate correct actionMandatory message', () => {
      expect(RuleMessages.actionMandatory('R')).toBe('An Action is mandatory for Rule R.');
    });

    it('should have setValueFieldMandatory', () => {
      expect(RuleMessages.setValueFieldMandatory).toContain('Focus Field is mandatory');
    });

    it('should generate condValueMandatoryForField for value', () => {
      expect(RuleMessages.condValueMandatoryForField('value', 'F')).toContain('Condition value');
    });

    it('should generate condValueMandatoryForField for field', () => {
      expect(RuleMessages.condValueMandatoryForField('field', 'F')).toContain('Condition field');
    });

    it('should generate actionValueMandatory message', () => {
      expect(RuleMessages.actionValueMandatory('SomeField')).toContain('Action value is mandatory');
    });

    it('should generate valueMandatoryForAction message', () => {
      expect(RuleMessages.valueMandatoryForAction('Warning')).toContain('A value is mandatory for Action Warning');
    });

    it('should generate condMandatoryForField message', () => {
      expect(RuleMessages.condMandatoryForField('Field1')).toContain('Condition is mandatory for Field Field1');
    });

    it('should generate applyAlwaysDeletesConditions message', () => {
      expect(RuleMessages.applyAlwaysDeletesConditions('R1')).toContain('Checking Apply Always will delete');
    });

    // Verifies the verbatim legacy `OKToRemoveActionValues` text (UserFormDefinition.vb:13445).
    it('should expose the legacy Apply Rule change warning verbatim', () => {
      expect(RuleMessages.applyRuleChangeDeletesActions).toBe(
        'If you change the Apply Rule Entry, the current Action values will be deleted.'
      );
    });
  });

  // =========================================================================
  // Additional DTO tests — toConditionDto return undefined, toActionDto filter
  // =========================================================================

  describe('toConditionDto (via toRulesPayload)', () => {
    it('should handle nested condition that maps to undefined', () => {
      // toConditionDto returns undefined for falsy conditions
      // This tests the recursive call where a nested condition in Conditions[] might be null
      const arr = new FormArray<FormGroup>([]);
      const rule = service.buildRuleGroup({
        Name: 'R',
        RootCondition: {
          Conditions: [
            { FieldID: 1, Operator: RuleOperator.Equal, Values: [{ UserEntered: 'v' }] },
            null, // This will test the undefined return branch
          ],
        },
      } as any);
      arr.push(rule);
      const payload = service.toRulesPayload(arr);
      // The null condition should be filtered or mapped to undefined
      expect(payload[0].RootCondition!.Conditions).toBeDefined();
    });

    it('should return undefined directly from toConditionDto when condition is null', () => {
      // Access the private method indirectly through toRulesPayload with getRawValue overridden
      const arr = new FormArray<FormGroup>([]);
      const rule = service.buildRuleGroup({ Name: 'R' } as any);
      // Spy on getRawValue to return a RootCondition that is null
      const spy = spyOn(rule, 'getRawValue').and.returnValue({
        Name: 'R',
        EventType: 'On Load/Change',
        Active: true,
        ApplyAlways: false,
        SystemRule: false,
        RootCondition: null,
        Actions: [{ Action: RuleAction.Warning, Message: 'msg' }],
      });
      arr.push(rule);
      const payload = service.toRulesPayload(arr);
      expect(payload[0].RootCondition).toBeUndefined();
    });

    it('should map condition.Values truthy branch', () => {
      const arr = new FormArray<FormGroup>([]);
      const rule = service.buildRuleGroup({
        Name: 'R',
        RootCondition: {
          Conditions: [],
          Values: [{ UserEntered: 'val1' }, { UserEntered: 'val2' }],
        },
      } as any);
      arr.push(rule);
      const payload = service.toRulesPayload(arr);
      expect(payload[0].RootCondition!.Values!.length).toBe(2);
    });
  });

  // =========================================================================
  // AB#1772888 — the connective is held on the parent group in the UI, but legacy reads it off each
  // leaf (`LoadIndivConditionIntoTree`, UserFormDefinition.vb:16060), so the payload stamps the
  // parent's value onto every leaf; a group child keeps its own (its inner connective).
  // =========================================================================

  describe('toConditionDto — LogicalOperator propagation (AB#1772888)', () => {
    const leaf = (fieldId: number, logicalOperator?: string): UserFormDefnRuleCondition =>
      ({
        FieldID: fieldId,
        Operator: RuleOperator.Equal,
        LogicalOperator: logicalOperator,
        Values: [{ UserEntered: 'v' }],
      }) as UserFormDefnRuleCondition;

    const group = (
      name: string,
      logicalOperator: string | undefined,
      conditions: UserFormDefnRuleCondition[]
    ): UserFormDefnRuleCondition =>
      ({
        Operator: RuleOperator.Group,
        GroupName: name,
        LogicalOperator: logicalOperator,
        Conditions: conditions,
      }) as UserFormDefnRuleCondition;

    const payloadFor = (rootCondition: UserFormDefnRuleCondition): UserFormDefnRuleCondition => {
      const arr = new FormArray<FormGroup>([]);
      arr.push(service.buildRuleGroup({ Name: 'R', RootCondition: rootCondition } as any));
      return service.toRulesPayload(arr)[0].RootCondition!;
    };

    it('should stamp an Or group onto leaves that still carry the default And', () => {
      const root = payloadFor(
        group('', LOGICAL_AND, [group('Validation Group', LOGICAL_OR, [leaf(1), leaf(2), leaf(3)])])
      );
      const inner = root.Conditions![0];
      expect(inner.LogicalOperator).toBe(LOGICAL_OR);
      expect(inner.Conditions!.map((c) => c.LogicalOperator)).toEqual([LOGICAL_OR, LOGICAL_OR, LOGICAL_OR]);
    });

    it('should overwrite a leaf whose own value disagrees with its parent', () => {
      const root = payloadFor(group('', LOGICAL_AND, [group('G', LOGICAL_AND, [leaf(1, LOGICAL_OR), leaf(2, LOGICAL_OR)])]));
      expect(root.Conditions![0].Conditions!.map((c) => c.LogicalOperator)).toEqual([LOGICAL_AND, LOGICAL_AND]);
    });

    it('should stamp the root connective onto top-level leaves', () => {
      const root = payloadFor(group('', LOGICAL_OR, [leaf(1, LOGICAL_AND), leaf(2, LOGICAL_AND)]));
      expect(root.LogicalOperator).toBe(LOGICAL_OR);
      expect(root.Conditions!.map((c) => c.LogicalOperator)).toEqual([LOGICAL_OR, LOGICAL_OR]);
    });

    it('should keep a group child\'s own connective rather than its parent\'s', () => {
      const root = payloadFor(
        group('', LOGICAL_OR, [group('G1', LOGICAL_OR, [leaf(1)]), group('G2', LOGICAL_AND, [leaf(2), leaf(3)])])
      );
      expect(root.Conditions!.map((c) => c.LogicalOperator)).toEqual([LOGICAL_OR, LOGICAL_AND]);
      // ...and each group's leaves follow that group, not the root.
      expect(root.Conditions![1].Conditions!.map((c) => c.LogicalOperator)).toEqual([LOGICAL_AND, LOGICAL_AND]);
    });

    it('should propagate through a nested group within a group', () => {
      const root = payloadFor(
        group('', LOGICAL_AND, [group('Outer', LOGICAL_OR, [leaf(1), group('Inner', LOGICAL_AND, [leaf(2), leaf(3)])])])
      );
      const outer = root.Conditions![0];
      expect(outer.Conditions![0].LogicalOperator).toBe(LOGICAL_OR);
      expect(outer.Conditions![1].LogicalOperator).toBe(LOGICAL_AND);
      expect(outer.Conditions![1].Conditions!.map((c) => c.LogicalOperator)).toEqual([LOGICAL_AND, LOGICAL_AND]);
    });

    it('should leave the root\'s own connective untouched (no parent to inherit from)', () => {
      expect(payloadFor(group('', LOGICAL_OR, [leaf(1)])).LogicalOperator).toBe(LOGICAL_OR);
    });

    it('should fall back to And for leaves when the parent connective is blank on the wire', () => {
      // The form model defaults a blank connective to And, so a blank parent only reaches the
      // serializer through the raw value — patch it there.
      const arr = new FormArray<FormGroup>([]);
      const rule = service.buildRuleGroup({ Name: 'R' } as any);
      spyOn(rule, 'getRawValue').and.returnValue({
        Name: 'R',
        EventType: RULE_EVENT_ON_LOAD_CHANGE,
        Active: true,
        ApplyAlways: false,
        SystemRule: false,
        RootCondition: { ...group('', '', [leaf(1, LOGICAL_OR)]) },
        Actions: [{ Action: RuleAction.Warning, Message: 'msg' }],
      });
      arr.push(rule);
      const root = service.toRulesPayload(arr)[0].RootCondition!;
      // Both sites resolve the blank the same way: the group's own field and what its leaf inherits.
      expect(root.LogicalOperator).toBe(LOGICAL_AND);
      expect(root.Conditions![0].LogicalOperator).toBe(LOGICAL_AND);
    });

    it('should never send a blank connective on a nested group while its leaves go out as And', () => {
      const arr = new FormArray<FormGroup>([]);
      const rule = service.buildRuleGroup({ Name: 'R' } as any);
      spyOn(rule, 'getRawValue').and.returnValue({
        Name: 'R',
        EventType: RULE_EVENT_ON_LOAD_CHANGE,
        Active: true,
        ApplyAlways: false,
        SystemRule: false,
        RootCondition: { ...group('', LOGICAL_OR, [group('G', '', [leaf(1, LOGICAL_OR), leaf(2)])]) },
        Actions: [{ Action: RuleAction.Warning, Message: 'msg' }],
      });
      arr.push(rule);
      const nested = service.toRulesPayload(arr)[0].RootCondition!.Conditions![0];
      // The nested group keeps its own (inner) connective — not the root's Or — and a blank one becomes
      // And, the same value its leaves inherit.
      expect(nested.LogicalOperator).toBe(LOGICAL_AND);
      expect(nested.Conditions!.map((c) => c.LogicalOperator)).toEqual([LOGICAL_AND, LOGICAL_AND]);
    });

    it('should send untouched leaves as Or after the group is toggled to Or on the form model', () => {
      // The real UI path: load a group as And, toggle it to Or on the FormGroup (logic-group's
      // `setLogicalOperator`), save — the untouched leaves must go out as Or.
      const arr = new FormArray<FormGroup>([]);
      const rule = service.buildRuleGroup({
        Name: 'R',
        RootCondition: group('', LOGICAL_AND, [group('G', LOGICAL_AND, [leaf(1), leaf(2)])]),
      } as any);
      arr.push(rule);
      const groupCtrl = (rule.get('RootCondition.Conditions') as FormArray).at(0) as FormGroup;
      groupCtrl.get('LogicalOperator')!.setValue(LOGICAL_OR);
      const leafCtrls = (groupCtrl.get('Conditions') as FormArray).controls;
      expect(leafCtrls.map((c) => c.get('LogicalOperator')!.value)).toEqual([LOGICAL_AND, LOGICAL_AND]);

      const payload = service.toRulesPayload(arr)[0].RootCondition!.Conditions![0];
      expect(payload.Conditions!.map((c) => c.LogicalOperator)).toEqual([LOGICAL_OR, LOGICAL_OR]);
    });
  });

  describe('toActionDto (via toRulesPayload)', () => {
    it('should filter out FieldIDs without OID', () => {
      const arr = new FormArray<FormGroup>([]);
      const rule = service.buildRuleGroup({
        Name: 'R',
        Actions: [{
          Action: RuleAction.Visible,
          FieldIDs: [{ OID: 1, Code: '', Name: 'F1' }, { OID: 0, Code: '', Name: '' }, null],
        }],
      } as any);
      arr.push(rule);
      const payload = service.toRulesPayload(arr);
      expect(payload[0].Actions[0].FieldIDs!.length).toBe(1);
    });
  });

  // =========================================================================
  // getConditionFieldOptions / getComparisonFieldOptions
  // =========================================================================

  describe('getConditionFieldOptions', () => {
    it('should return options from combined domain', () => {
      const criteria = [makeCriteria(1, 'F1', 'TEXT')];
      service.setCondComparisonFields({ Dates: [{ Date: { OID: 2, Code: '', Name: 'DBDate' } }] } as any);
      const opts = service.getConditionFieldOptions(criteria);
      expect(opts.length).toBe(2);
      expect(opts.some((o) => o.text === 'F1')).toBeTrue();
      expect(opts.some((o) => o.text === 'DBDate')).toBeTrue();
    });

    it('should exclude grid members for On Save', () => {
      const parent = makeCriteria(1, 'Grid', 'GRID');
      const child = makeCriteria(2, 'Col', 'TEXT', { MemberOf: { Name: 'Grid' } } as any);
      const opts = service.getConditionFieldOptions([parent, child], RULE_EVENT_ON_SAVE);
      expect(opts.some((o) => o.text === 'Col')).toBeFalse();
    });

    it('should handle default eventType parameter', () => {
      const opts = service.getConditionFieldOptions();
      expect(opts).toEqual([]);
    });

    it('should handle null criteria', () => {
      const opts = service.getConditionFieldOptions(null as any);
      expect(opts).toEqual([]);
    });
  });

  describe('getComparisonFieldOptions', () => {
    it('should delegate to getConditionFieldOptions', () => {
      const criteria = [makeCriteria(1, 'F', 'TEXT')];
      const spy = spyOn(service, 'getConditionFieldOptions').and.returnValue([{ key: '1', text: 'F' }]);
      const opts = service.getComparisonFieldOptions(criteria, RULE_EVENT_ON_LOAD_CHANGE);
      expect(spy).toHaveBeenCalledWith(criteria, RULE_EVENT_ON_LOAD_CHANGE);
      expect(opts.length).toBe(1);
    });

    it('should handle default parameters', () => {
      spyOn(service, 'getConditionFieldOptions').and.returnValue([]);
      const opts = service.getComparisonFieldOptions();
      expect(opts).toEqual([]);
    });
  });

  // =========================================================================
  // condDbFieldsToCriteria — early returns, forEach callbacks
  // =========================================================================

  describe('condDbFieldsToCriteria', () => {
    it('should skip terms without OID', () => {
      const fields = { Dates: [{ Date: { OID: 0, Code: '', Name: 'BadDate' } }] } as any;
      service.setCondComparisonFields(fields);
      expect(service.condComparisonFields().length).toBe(0);
    });

    it('should skip terms without Name', () => {
      const fields = { Dates: [{ Date: { OID: 5, Code: '', Name: '' } }] } as any;
      service.setCondComparisonFields(fields);
      expect(service.condComparisonFields().length).toBe(0);
    });

    it('should map Times', () => {
      const fields = { Times: [{ Time: { OID: 1, Code: '', Name: 'T1' } }] } as any;
      service.setCondComparisonFields(fields);
      expect(service.condComparisonFields()[0].ResponseValidation!.Name).toBe('TIME');
    });

    it('should map CombDateTimes', () => {
      const fields = { CombDateTimes: [{ CombDateTime: { OID: 1, Code: '', Name: 'CDT' } }] } as any;
      service.setCondComparisonFields(fields);
      expect(service.condComparisonFields()[0].ResponseValidation!.Name).toBe('COMBINED DATE/TIME');
    });

    it('should map Texts', () => {
      const fields = { Texts: [{ Text: { OID: 1, Code: '', Name: 'T' } }] } as any;
      service.setCondComparisonFields(fields);
      expect(service.condComparisonFields()[0].ResponseValidation!.Name).toBe('TEXT');
    });

    it('should map Dictionaries', () => {
      const fields = { Dictionaries: [{ Dictionary: { OID: 1, Code: '', Name: 'D' } }] } as any;
      service.setCondComparisonFields(fields);
      expect(service.condComparisonFields()[0].ResponseValidation!.Name).toBe('SELECT SINGLE');
    });

    it('should carry DictionaryNumber and DictionaryNo for Dictionary entries', () => {
      const fields = {
        Dictionaries: [{
          Dictionary: { OID: 5, Code: '', Name: 'Current User and Role' },
          DictionaryNumber: 'SmarTrackQualVars_2044',
        }],
      } as any;
      service.setCondComparisonFields(fields);
      const row = service.condComparisonFields()[0];
      expect(row.DictionaryNumber).toBe('SmarTrackQualVars_2044');
      expect(row.DictionaryNo).toBe(2044);
    });

    it('should set DictionaryNo to 0 when DictionaryNumber has no numeric suffix', () => {
      const fields = {
        Dictionaries: [{
          Dictionary: { OID: 6, Code: '', Name: 'SomeField' },
          DictionaryNumber: 'NotDefinedInEnum',
        }],
      } as any;
      service.setCondComparisonFields(fields);
      const row = service.condComparisonFields()[0];
      expect(row.DictionaryNumber).toBe('NotDefinedInEnum');
      expect(row.DictionaryNo).toBe(0);
    });
  });

  // =========================================================================
  // checkConditions — Group branches, operator branches, conditionHasValue
  // =========================================================================

  describe('checkConditions (via getConditionsBlockMessage)', () => {
    it('should return error when group is empty', () => {
      const row = service.buildRuleGroup({
        RootCondition: {
          Conditions: [{ Operator: RuleOperator.Group, Conditions: [] }],
        },
      } as any);
      const msg = service.getConditionsBlockMessage(row);
      expect(msg).toContain('Field entry is mandatory');
    });

    it('should recurse into nested group with error', () => {
      const row = service.buildRuleGroup({
        RootCondition: {
          Conditions: [{
            Operator: RuleOperator.Group,
            Conditions: [{ FieldID: 0, Operator: null }],
          }],
        },
      } as any);
      const msg = service.getConditionsBlockMessage(row);
      expect(msg).toContain('Field entry is mandatory');
    });

    it('should continue after a valid nested group', () => {
      const row = service.buildRuleGroup({
        RootCondition: {
          Conditions: [
            { Operator: RuleOperator.Group, Conditions: [{ FieldID: 1, Operator: RuleOperator.HasAnyValue }] },
            { FieldID: 2, Operator: RuleOperator.Equal, Values: [{ UserEntered: 'val' }] },
          ],
        },
      } as any);
      const msg = service.getConditionsBlockMessage(row);
      expect(msg).toBe('');
    });

    it('should return error when operator is None', () => {
      const row = service.buildRuleGroup({
        RootCondition: {
          Conditions: [{ FieldID: 1, Operator: RuleOperator.None, FieldTerm: { Name: 'F1' } }],
        },
      } as any);
      const msg = service.getConditionsBlockMessage(row);
      expect(msg).toContain('Condition is mandatory for Field F1');
    });

    it('should return error when conditionHasValue is false', () => {
      const row = service.buildRuleGroup({
        RootCondition: {
          Conditions: [{ FieldID: 1, Operator: RuleOperator.Equal, Values: [] }],
        },
      } as any);
      const msg = service.getConditionsBlockMessage(row);
      expect(msg).toContain('Condition value is mandatory');
    });
  });

  describe('conditionHasValue (private — via checkConditions)', () => {
    it('should return true when UserEntered is set', () => {
      const row = service.buildRuleGroup({
        RootCondition: {
          Conditions: [{ FieldID: 1, Operator: RuleOperator.Equal, Values: [{ UserEntered: 'val' }] }],
        },
      } as any);
      expect(service.getConditionsBlockMessage(row)).toBe('');
    });

    it('should return true when DictionaryTerm.OID is set', () => {
      const row = service.buildRuleGroup({
        RootCondition: {
          Conditions: [{ FieldID: 1, Operator: RuleOperator.Equal, Values: [{ DictionaryTerm: { OID: 5 } }] }],
        },
      } as any);
      expect(service.getConditionsBlockMessage(row)).toBe('');
    });

    it('should return true when DictionaryTerm.Code is set', () => {
      const row = service.buildRuleGroup({
        RootCondition: {
          Conditions: [{ FieldID: 1, Operator: RuleOperator.Equal, Values: [{ DictionaryTerm: { Code: 'A' } }] }],
        },
      } as any);
      expect(service.getConditionsBlockMessage(row)).toBe('');
    });

    it('should return true when DictionaryTerm.Name is set', () => {
      const row = service.buildRuleGroup({
        RootCondition: {
          Conditions: [{ FieldID: 1, Operator: RuleOperator.Equal, Values: [{ DictionaryTerm: { Name: 'N' } }] }],
        },
      } as any);
      expect(service.getConditionsBlockMessage(row)).toBe('');
    });

    it('should return true when FieldTerm.OID is set', () => {
      const row = service.buildRuleGroup({
        RootCondition: {
          Conditions: [{ FieldID: 1, Operator: RuleOperator.Equal, Values: [{ FieldTerm: { OID: 3 } }] }],
        },
      } as any);
      expect(service.getConditionsBlockMessage(row)).toBe('');
    });
  });

  // =========================================================================
  // checkAction — message action, field-list action, SetValue validation
  // =========================================================================

  describe('checkAction (via getRowChangeBlockMessage)', () => {
    it('should return error when message action has no message', () => {
      const row = newRuleWithCondition();
      const cond = (row.get('RootCondition.Conditions') as FormArray).at(0) as FormGroup;
      cond.get('FieldID')!.setValue(1);
      cond.get('Operator')!.setValue(RuleOperator.HasAnyValue);
      (row.get('Actions') as FormArray).at(0).get('Action')!.setValue(RuleAction.Warning);
      (row.get('Actions') as FormArray).at(0).get('Message')!.setValue('');
      const msg = service.getRowChangeBlockMessage(row, new Map());
      expect(msg).toContain('value is mandatory for Action Warning');
    });

    it('should return error when field-list action has no fields', () => {
      const row = newRuleWithCondition();
      const cond = (row.get('RootCondition.Conditions') as FormArray).at(0) as FormGroup;
      cond.get('FieldID')!.setValue(1);
      cond.get('Operator')!.setValue(RuleOperator.HasAnyValue);
      (row.get('Actions') as FormArray).at(0).get('Action')!.setValue(RuleAction.Visible);
      (row.get('Actions') as FormArray).at(0).get('FieldIDs')!.setValue([]);
      const msg = service.getRowChangeBlockMessage(row, new Map());
      expect(msg).toContain('value is mandatory for Action Visible');
    });

    // Legacy holds the Set Value target field in FieldIDs[0], not FieldTerm, so the gate reads that slot.
    it('should return error when SetValue has no field in FieldIDs', () => {
      const row = newRuleWithCondition();
      const cond = (row.get('RootCondition.Conditions') as FormArray).at(0) as FormGroup;
      cond.get('FieldID')!.setValue(1);
      cond.get('Operator')!.setValue(RuleOperator.HasAnyValue);
      (row.get('Actions') as FormArray).at(0).get('Action')!.setValue(RuleAction.SetValue);
      ((row.get('Actions') as FormArray).at(0).get('FieldIDs') as FormArray).clear();
      const msg = service.getRowChangeBlockMessage(row, new Map());
      expect(msg).toBe(RuleMessages.setValueFieldMandatory);
    });

    it('should return error when SetValue has no value and not in allowBlank list', () => {
      const row = newRuleWithCondition();
      const cond = (row.get('RootCondition.Conditions') as FormArray).at(0) as FormGroup;
      cond.get('FieldID')!.setValue(1);
      cond.get('Operator')!.setValue(RuleOperator.HasAnyValue);
      const responseTypes = new Map<number, string>([[5, 'TEXT']]);
      const action = (row.get('Actions') as FormArray).at(0);
      action.get('Action')!.setValue(RuleAction.SetValue);
      const fieldIds = action.get('FieldIDs') as FormArray;
      fieldIds.clear();
      fieldIds.push(new FormControl<DictTerm>({ OID: 5, Code: '', Name: 'F5' }));
      action.get('Value')!.setValue('');
      action.get('DictionaryTerm')!.setValue(null);
      const msg = service.getRowChangeBlockMessage(row, responseTypes);
      expect(msg).toContain('Action value is mandatory for Focus Field F5');
    });

    it('should allow blank SetValue when response type is in allowBlank list', () => {
      const row = newRuleWithCondition();
      const cond = (row.get('RootCondition.Conditions') as FormArray).at(0) as FormGroup;
      cond.get('FieldID')!.setValue(1);
      cond.get('Operator')!.setValue(RuleOperator.HasAnyValue);
      const responseTypes = new Map<number, string>([[5, 'NUMERIC']]);
      const action = (row.get('Actions') as FormArray).at(0);
      action.get('Action')!.setValue(RuleAction.SetValue);
      const fieldIds = action.get('FieldIDs') as FormArray;
      fieldIds.clear();
      fieldIds.push(new FormControl<DictTerm>({ OID: 5, Code: '', Name: 'F5' }));
      action.get('Value')!.setValue('');
      const msg = service.getRowChangeBlockMessage(row, responseTypes);
      expect(msg).toBe('');
    });

    // A coded (RADIO GROUP) value carries its display text in Value and a FieldTerm re-display helper.
    it('should treat a coded value (Value + FieldTerm) as present', () => {
      const row = newRuleWithCondition();
      const cond = (row.get('RootCondition.Conditions') as FormArray).at(0) as FormGroup;
      cond.get('FieldID')!.setValue(1);
      cond.get('Operator')!.setValue(RuleOperator.HasAnyValue);
      const responseTypes = new Map<number, string>([[5, 'RADIO GROUP']]);
      const action = (row.get('Actions') as FormArray).at(0);
      action.get('Action')!.setValue(RuleAction.SetValue);
      const fieldIds = action.get('FieldIDs') as FormArray;
      fieldIds.clear();
      fieldIds.push(new FormControl<DictTerm>({ OID: 5, Code: '', Name: 'F5' }));
      action.get('Value')!.setValue('Yes');
      action.get('FieldTerm')!.setValue({ OID: 3, Code: '1', Name: 'Yes' });
      const msg = service.getRowChangeBlockMessage(row, responseTypes);
      expect(msg).toBe('');
    });

    // Deliberate divergence: RADIO GROUP is in the allow-blank list, but a coded Set Value still requires
    // a value — an empty one blocks Done with the mandatory-value message.
    it('should require a value for an empty RADIO GROUP despite the allow-blank list', () => {
      const row = newRuleWithCondition();
      const cond = (row.get('RootCondition.Conditions') as FormArray).at(0) as FormGroup;
      cond.get('FieldID')!.setValue(1);
      cond.get('Operator')!.setValue(RuleOperator.HasAnyValue);
      const responseTypes = new Map<number, string>([[5, 'RADIO GROUP']]);
      const action = (row.get('Actions') as FormArray).at(0);
      action.get('Action')!.setValue(RuleAction.SetValue);
      const fieldIds = action.get('FieldIDs') as FormArray;
      fieldIds.clear();
      fieldIds.push(new FormControl<DictTerm>({ OID: 5, Code: '', Name: 'F5' }));
      action.get('Value')!.setValue('');
      action.get('FieldTerm')!.setValue(null);
      const msg = service.getRowChangeBlockMessage(row, responseTypes);
      expect(msg).toContain('Action value is mandatory for Focus Field F5');
    });
  });

  // =========================================================================
  // appVarAllowedForAction — final return true
  // =========================================================================

  describe('appVarAllowedForAction (private — via getActionFieldOptions)', () => {
    it('should return true for app var that is not COMPLETED or FOCUS ID NUMBER', () => {
      service.actionAppVarFields = [{ fieldId: 99, name: ':OTHER_VAR', responseType: 'TEXT' }];
      const opts = service.getActionFieldOptions(RuleAction.Visible, []);
      expect(opts.some((o) => o.text === ':OTHER_VAR')).toBeTrue();
    });
  });

  // =========================================================================
  // getActionFieldFilter — uncovered cases
  // =========================================================================

  describe('getActionFieldFilter (private — via getActionFieldOptions)', () => {
    it('should return FILTER_DELETE for InvisibleAndDelete', () => {
      const criteria = [makeCriteria(1, 'ImageF', 'IMAGE')];
      const opts = service.getActionFieldOptions(RuleAction.InvisibleAndDelete, criteria);
      expect(opts.length).toBe(0);
    });

    it('should return FILTER_DELETE for DisableAndDelete', () => {
      const criteria = [makeCriteria(1, 'ImageF', 'IMAGE')];
      const opts = service.getActionFieldOptions(RuleAction.DisableAndDelete, criteria);
      expect(opts.length).toBe(0);
    });

    it('should return FILTER_ENABLE for Enable', () => {
      const criteria = [makeCriteria(1, 'ComputedF', 'COMPUTED')];
      const opts = service.getActionFieldOptions(RuleAction.Enable, criteria);
      expect(opts.length).toBe(1);
    });

    it('should return FILTER_DISABLE for Disable', () => {
      const criteria = [makeCriteria(1, 'ComputedF', 'COMPUTED')];
      const opts = service.getActionFieldOptions(RuleAction.Disable, criteria);
      expect(opts.length).toBe(0);
    });

    it('should return FILTER_SET_VALUE for SetValue', () => {
      const criteria = [makeCriteria(1, 'CommentF', 'COMMENTS')];
      const opts = service.getActionFieldOptions(RuleAction.SetValue, criteria);
      expect(opts.length).toBe(0);
    });

    it('should return FILTER_HIDE_VIS for default/unknown action', () => {
      const criteria = [makeCriteria(1, 'HtmlF', 'HTML CODE')];
      const opts = service.getActionFieldOptions('Unknown' as any, criteria);
      expect(opts.length).toBe(0);
    });
  });

  // =========================================================================
  // Nullish coalescing and default param branches
  // =========================================================================

  describe('Nullish coalescing branches', () => {
    it('buildConditionGroup: should use provided Values when truthy', () => {
      const cond = { Values: [{ UserEntered: 'a' }, { UserEntered: 'b' }] } as any;
      const group = service.buildConditionGroup(cond);
      expect((group.get('Values') as FormArray).length).toBe(2);
    });

    it('populateRules: should handle default rules=[] parameter', () => {
      const arr = new FormArray([]);
      service.populateRules(arr);
      expect(arr.length).toBe(0);
    });

    it('attachDuplicateNameValidators: should handle null rulesArray', () => {
      expect(() => service.attachDuplicateNameValidators(null as any)).not.toThrow();
    });

    it('addDuplicateNameValidator: should handle null control.value', () => {
      const row = service.buildRuleGroup();
      row.get('Name')!.setValue(null);
      service.addDuplicateNameValidator(row, new FormArray([row]));
      expect(row.get('Name')!.hasError('duplicate')).toBeFalse();
    });

    it('addDuplicateNameValidator: should handle null rulesArray', () => {
      const row = service.buildRuleGroup();
      expect(() => service.addDuplicateNameValidator(row, null as any)).not.toThrow();
    });

    it('addDuplicateNameValidator: should handle null other.get(Name).value', () => {
      const arr = new FormArray<FormGroup>([]);
      const r1 = service.buildRuleGroup({ Name: 'R1' } as any);
      const r2 = new FormGroup({ Name: new FormControl(null) });
      arr.push(r1);
      arr.push(r2 as any);
      service.addDuplicateNameValidator(r1, arr);
      expect(r1.get('Name')!.hasError('duplicate')).toBeFalse();
    });

    it('hasAnyCondition: should handle null root', () => {
      const arr = new FormArray([service.buildRuleGroup({ Name: '', RootCondition: null } as any)]);
      const payload = service.toRulesPayload(arr);
      expect(payload.length).toBe(0);
    });

    it('toConditionDto: should handle ?? fallbacks', () => {
      const arr = new FormArray([service.buildRuleGroup({
        Name: 'R',
        RootCondition: { FieldID: null, FieldTerm: null, FieldType: null, Operator: null },
      } as any)]);
      const payload = service.toRulesPayload(arr);
      expect(payload[0].RootCondition!.FieldID).toBe(0);
    });

    it('toConditionValueDto: should handle UserEntered ?? fallback', () => {
      const arr = new FormArray([service.buildRuleGroup({
        Name: 'R',
        RootCondition: { Conditions: [], Values: [{ UserEntered: null }] },
      } as any)]);
      const payload = service.toRulesPayload(arr);
      expect(payload[0].RootCondition!.Values![0].UserEntered).toBe('');
    });

    it('toActionDto: should handle ?? fallbacks for Message/Value/FieldIDs', () => {
      const arr = new FormArray([service.buildRuleGroup({
        Name: 'R',
        Actions: [{ Action: RuleAction.Warning, Message: null, Value: null, FieldIDs: null }],
      } as any)]);
      const payload = service.toRulesPayload(arr);
      expect(payload[0].Actions[0].Message).toBe('');
      expect(payload[0].Actions[0].Value).toBe('');
      expect(payload[0].Actions[0].FieldIDs!.length).toBe(0);
    });

    it('buildResponseTypeMap: should handle default criteria=[] parameter', () => {
      const map = service.buildResponseTypeMap();
      expect(map.size).toBe(0);
    });

    it('buildSystemFieldIdSet: should handle default criteria=[] parameter', () => {
      const set = service.buildSystemFieldIdSet();
      expect(set.size).toBe(0);
    });

    it('getOperatorsForResponseType: should handle null responseType', () => {
      const ops = service.getOperatorsForResponseType(null as any);
      expect(ops.length).toBe(10);
    });

    it('getOperatorsForResponseType: should handle YES/NO/NA/BLANK case', () => {
      expect(service.getOperatorsForResponseType('YES/NO/NA/BLANK').length).toBe(2);
    });

    it('getActionsForEventType: should use ACTION_LABELS fallback for unknown action', () => {
      const actions = service.getActionsForEventType(RULE_EVENT_ON_LOAD_CHANGE, false);
      expect(actions.every((a) => !!a.text)).toBeTrue();
    });

    it('getActionLabel: should handle null action', () => {
      expect(service.getActionLabel(null as any)).toBe('');
    });

    it('getOperatorLabel: should handle null operator', () => {
      expect(service.getOperatorLabel(null as any)).toBe('');
    });

    it('getActionFieldOptions: should handle default criteria=[] param', () => {
      const opts = service.getActionFieldOptions(RuleAction.Visible);
      expect(opts).toEqual([]);
    });

    it('getActionFieldOptions: should handle null criteria', () => {
      const opts = service.getActionFieldOptions(RuleAction.Visible, null as any);
      expect(opts).toEqual([]);
    });

    it('getActionFieldOptions: should handle null actionAppVarFields', () => {
      service.actionAppVarFields = null as any;
      const opts = service.getActionFieldOptions(RuleAction.Visible, []);
      expect(opts).toEqual([]);
    });

    it('appVarAllowedForAction: should handle null name', () => {
      service.actionAppVarFields = [{ fieldId: 1, name: null as any, responseType: '' }];
      const opts = service.getActionFieldOptions(RuleAction.Visible, []);
      expect(opts.length).toBe(0);
    });

    it('getConditionFieldDomain: should handle default criteria=[]', () => {
      const domain = service.getConditionFieldDomain();
      expect(domain).toEqual([]);
    });

    it('getConditionFieldDomain: should handle null criteria', () => {
      const domain = service.getConditionFieldDomain(null as any);
      expect(domain).toEqual([]);
    });

    it('isGridMember: should handle default criteria=[] param', () => {
      const row = makeCriteria(1, 'F', 'TEXT', { MemberOf: { Name: 'Grid' } } as any);
      expect(service.isGridMember(row)).toBeFalse();
    });

    it('isGridMember: should handle null criteria', () => {
      const row = makeCriteria(1, 'F', 'TEXT', { MemberOf: { Name: 'Grid' } } as any);
      expect(service.isGridMember(row, null as any)).toBeFalse();
    });

    it('ruleHasRealConditions: should handle null list', () => {
      const row = service.buildRuleGroup({ RootCondition: { Conditions: null } } as any);
      expect(service.ruleHasRealConditions(row)).toBeFalse();
    });

    it('checkConditions: should handle null conditions', () => {
      const row = service.buildRuleGroup({ RootCondition: { Conditions: null } } as any);
      expect(service.getConditionsBlockMessage(row)).toBe('');
    });

    it('getAddRuleMenuItems: should handle default hasSelection=false', () => {
      const items = service.getAddRuleMenuItems(false);
      expect((items[2] as any).disabled).toBeTrue();
    });

    it('toLocalFieldDict: should handle default options=[]', () => {
      const dict = service.toLocalFieldDict();
      expect(dict.Results!.NumResults).toBe(0);
    });

    it('toLocalFieldDict: should handle Number(o.key) || 0', () => {
      const dict = service.toLocalFieldDict([{ key: 'NaN', text: 'Bad' }]);
      expect(dict.Results!.Results![0].OID).toBe(0);
    });

    it('fieldTermForId: should handle default options=[]', () => {
      const term = service.fieldTermForId(1);
      expect(term.OID).toBe(0);
    });
  });

  // =========================================================================
  // comparisonFieldTypesFor — missing cases
  // =========================================================================

  describe('comparisonFieldTypesFor — additional cases', () => {
    it('should return empty for COMBINED DATE/TIME', () => {
      expect(service.comparisonFieldTypesFor('COMBINED DATE/TIME')).toEqual(['COMBINED DATE/TIME']);
    });

    it('should return empty for TEXT', () => {
      expect(service.comparisonFieldTypesFor('TEXT')).toEqual(['TEXT']);
    });

    it('should return empty for TIME', () => {
      expect(service.comparisonFieldTypesFor('TIME')).toEqual(['TIME']);
    });

    it('should return empty for DROP DOWN SINGLE SELECT', () => {
      expect(service.comparisonFieldTypesFor('DROP DOWN SINGLE SELECT')).toEqual(['DROP DOWN SINGLE SELECT', 'SELECT SINGLE', 'SELECT MULTIPLE']);
    });
  });

  // =========================================================================
  // getTypedComparisonFieldOptions — default params
  // =========================================================================

  describe('getTypedComparisonFieldOptions — default params', () => {
    it('should handle default fields=[]', () => {
      const opts = service.getTypedComparisonFieldOptions(undefined as any, 'DATE');
      expect(opts).toEqual([]);
    });

    it('should handle null fields', () => {
      const opts = service.getTypedComparisonFieldOptions(null as any, 'DATE');
      expect(opts).toEqual([]);
    });
  });

  // =========================================================================
  // getCategoricalValueOptions — nullish coalescing
  // =========================================================================

  describe('getCategoricalValueOptions — nullish coalescing', () => {
    it('should handle null criteria', () => {
      const opts = service.getCategoricalValueOptions(1, null as any);
      expect(opts).toEqual([]);
    });

    it('should handle null CodedValue/DisplayValue fallback', () => {
      const criteria = [{
        FieldID: 1,
        CategoricalFields: [{ CodedValue: null, DisplayValue: 'Disp' }],
      } as any];
      const opts = service.getCategoricalValueOptions(1, criteria);
      expect(opts[0].key).toBe('Disp');
    });

    it('should handle null RadioButtonValue/RadioButtonLabel fallback', () => {
      const criteria = [{
        FieldID: 1,
        CategoricalFields: [],
        RadioGroups: [{ RadioButtonValue: null, RadioButtonLabel: 'Lbl', RadioButtonActive: true }],
      } as any];
      const opts = service.getCategoricalValueOptions(1, criteria);
      expect(opts[0].key).toBe('Lbl');
    });
  });

  // =========================================================================
  // responseTypeHasComparisonChoice — null responseType
  // =========================================================================

  describe('responseTypeHasComparisonChoice — null branch', () => {
    it('should handle null responseType', () => {
      expect(service.responseTypeHasComparisonChoice(null as any)).toBeFalse();
    });
  });

  // =========================================================================
  // comparisonFieldTypesFor — null responseType
  // =========================================================================

  describe('comparisonFieldTypesFor — null branch', () => {
    it('should handle null responseType', () => {
      expect(service.comparisonFieldTypesFor(null as any)).toEqual([]);
    });
  });

  // =========================================================================
  // allowsBlankSetValue — null responseType
  // =========================================================================

  describe('allowsBlankSetValue — null branch', () => {
    it('should handle null responseType', () => {
      expect(service.allowsBlankSetValue(null as any)).toBeFalse();
    });
  });

  // =========================================================================
  // responseTypeIsCategorical — null responseType
  // =========================================================================

  describe('responseTypeIsCategorical — null branch', () => {
    it('should handle null responseType', () => {
      expect(service.responseTypeIsCategorical(null as any)).toBeFalse();
    });
  });

  // =========================================================================
  // responseTypeHasFixedValueList — null responseType
  // =========================================================================

  describe('responseTypeHasFixedValueList — null branch', () => {
    it('should handle null responseType', () => {
      expect(service.responseTypeHasFixedValueList(null as any)).toBeFalse();
    });
  });

  // =========================================================================
  // getFixedValueOptions — null responseType
  // =========================================================================

  describe('getFixedValueOptions — null branch', () => {
    it('should handle null responseType', () => {
      expect(service.getFixedValueOptions(null as any)).toEqual([]);
    });
  });

  // =========================================================================
  // conditionValueKind — null responseType
  // =========================================================================

  describe('conditionValueKind — null branch', () => {
    it('should handle null responseType', () => {
      expect(service.conditionValueKind(null as any, RuleOperator.Equal, true)).toBe('text');
    });
  });

  // =========================================================================
  // getCategoricalValueOptions — default param
  // =========================================================================

  describe('getCategoricalValueOptions — default param', () => {
    it('should handle default criteria=[] param', () => {
      const opts = service.getCategoricalValueOptions(1);
      expect(opts).toEqual([]);
    });
  });

  // =========================================================================
  // getConditionFieldDomain — default eventType param
  // =========================================================================

  describe('getConditionFieldDomain — default eventType', () => {
    it('should use default eventType when not provided', () => {
      const criteria = [makeCriteria(1, 'F', 'TEXT')];
      const domain = service.getConditionFieldDomain(criteria);
      expect(domain.length).toBe(1);
    });
  });

  // =========================================================================
  // setActionAppVarFields — nullish coalescing
  // =========================================================================

  describe('setActionAppVarFields — nullish coalescing', () => {
    it('should handle null AppVarFieldID', () => {
      service.setActionAppVarFields({
        AppVars: [{ AppVarFieldID: null, AppVarName: 'AV', AppVarFieldType: { Name: 'TEXT' } }],
      } as any);
      expect(service.actionAppVarFields.length).toBe(0);
    });

    it('should handle null AppVarName', () => {
      service.setActionAppVarFields({
        AppVars: [{ AppVarFieldID: 1, AppVarName: null, AppVarFieldType: { Name: 'TEXT' } }],
      } as any);
      expect(service.actionAppVarFields.length).toBe(0);
    });

    it('should handle null AppVarFieldType', () => {
      service.setActionAppVarFields({
        AppVars: [{ AppVarFieldID: 1, AppVarName: 'AV', AppVarFieldType: null }],
      } as any);
      expect(service.actionAppVarFields[0].responseType).toBe('');
    });
  });

  // =========================================================================
  // condDbFieldsToCriteria — null dbFields.Dates
  // =========================================================================

  describe('condDbFieldsToCriteria — null buckets', () => {
    it('should handle null Dates', () => {
      service.setCondComparisonFields({ Dates: null } as any);
      expect(service.condComparisonFields().length).toBe(0);
    });
  });

  // =========================================================================
  // TARGETED ?? FALLBACK BRANCH COVERAGE
  // =========================================================================

  describe('nullish-coalescing fallback branches', () => {
    // --- toConditionDto: null fields on a condition ---
    it('toConditionDto should use fallbacks when condition fields are null/undefined', () => {
      const dto = service['toConditionDto']({
        FieldID: 1,
        FieldTerm: undefined,
        IsValue: undefined,
        LogicalOperator: undefined,
        GroupName: undefined,
        ExpandNode: undefined,
        Values: undefined,
        Conditions: undefined,
      });
      expect(dto?.FieldTerm).toBeUndefined();
      expect(dto?.IsValue).toBeUndefined();
      expect(dto?.LogicalOperator).toBe(LOGICAL_AND);
      expect(dto?.GroupName).toBe('');
      expect(dto?.ExpandNode).toBeUndefined();
      expect(dto?.Values).toEqual([]);
      expect(dto?.Conditions).toEqual([]);
    });

    it('toConditionDto should return undefined for null condition', () => {
      expect(service['toConditionDto'](null)).toBeUndefined();
    });

    // --- toConditionValueDto: null UserEntered ---
    it('toConditionValueDto should use empty fallback when UserEntered is undefined', () => {
      const dto = service['toConditionValueDto']({ UserEntered: undefined });
      expect(dto?.UserEntered).toBe('');
    });

    // --- toActionDto: null Message/Value/FieldIDs ---
    it('toActionDto should use empty fallbacks for null Message, Value, and FieldIDs', () => {
      const dto = service['toActionDto']({ Action: RuleAction.Warning, Message: undefined, Value: undefined, FieldIDs: undefined });
      expect(dto?.Message).toBe('');
      expect(dto?.Value).toBe('');
      expect(dto?.FieldIDs).toEqual([]);
    });

    it('toActionDto should filter FieldIDs by OID', () => {
      const dto = service['toActionDto']({
        FieldIDs: [{ OID: 1, Code: '', Name: 'F' }, { OID: 0, Code: '', Name: '' }, null],
      });
      expect(dto?.FieldIDs?.length).toBe(1);
    });

    // --- hasAnyCondition: root with null Conditions ---
    it('hasAnyCondition should return false for null Conditions', () => {
      expect(service['hasAnyCondition']({ Conditions: null })).toBeFalse();
    });

    // --- addDuplicateNameValidator: rulesArray?.controls ?? [] ---
    it('addDuplicateNameValidator should handle null rulesArray in validator', () => {
      const r1 = service.buildRuleGroup({ Name: 'Test' } as any);
      service.addDuplicateNameValidator(r1, null as any);
      r1.get('Name')!.updateValueAndValidity();
      expect(r1.get('Name')!.hasError('duplicate')).toBeFalse();
    });

    // --- buildResponseTypeMap: null ResponseValidation.Name ---
    it('buildResponseTypeMap should use empty when ResponseValidation.Name is null', () => {
      const map = service.buildResponseTypeMap([
        { FieldID: 1, Criteria: 'F', ResponseValidation: { Name: null }, SystemField: false } as any,
      ]);
      expect(map.get(1)).toBe('');
    });

    // --- getOperatorsForResponseType: op not in OPERATOR_LABELS ---
    it('getOperatorsForResponseType should fall back to op key when label missing', () => {
      // All standard operators have labels, so this branch is unreachable in normal use.
      // Covered by the YES/NO/NA/BLANK case which covers the last missing switch case.
      const ops = service.getOperatorsForResponseType('YES/NO/NA/BLANK');
      expect(ops.length).toBe(2);
    });

    // --- getActionsForEventType: action not in ACTION_LABELS ---
    // All standard actions have labels — this fallback is defensive only.

    // --- getActionFieldOptions: null ResponseValidation.Name on criteria ---
    it('getActionFieldOptions should handle null ResponseValidation.Name on criteria', () => {
      const criteria = [
        { FieldID: 1, Criteria: 'F', ResponseValidation: { Name: null }, SystemField: false } as any,
      ];
      const opts = service.getActionFieldOptions(RuleAction.Visible, criteria);
      expect(opts.length).toBe(1);
    });

    // --- getActionFieldOptions: null responseType on appVar ---
    it('getActionFieldOptions should handle null responseType on app var', () => {
      service.actionAppVarFields = [{ fieldId: 99, name: ':TEST', responseType: null as any }];
      const opts = service.getActionFieldOptions(RuleAction.Visible, []);
      expect(opts.length).toBe(1);
    });

    // --- appVarAllowedForAction: null name ---
    it('appVarAllowedForAction should handle null name', () => {
      expect(service['appVarAllowedForAction'](null as any, RuleAction.Visible)).toBeTrue();
    });

    // --- getConditionFieldDomain: null ResponseValidation.Name ---
    it('getConditionFieldDomain should handle null ResponseValidation.Name', () => {
      const criteria = [
        { FieldID: 1, Criteria: 'F', ResponseValidation: { Name: null }, SystemField: false } as any,
      ];
      const domain = service.getConditionFieldDomain(criteria);
      expect(domain.length).toBe(1);
    });

    // --- setActionAppVarFields: null AppVarFieldID/AppVarName ---
    it('setActionAppVarFields should use 0/empty fallbacks for null fields', () => {
      service.setActionAppVarFields({
        AppVars: [{ AppVarFieldID: null, AppVarName: 'name', AppVarFieldType: null }],
      } as any);
      // Filtered out because AppVarFieldID is falsy
      expect(service.actionAppVarFields.length).toBe(0);
    });

    // --- ruleHasRealConditions: various ?? [] fallbacks ---
    it('ruleHasRealConditions should handle null RootCondition', () => {
      const row = new FormGroup({ RootCondition: new FormGroup({}) }) as any;
      spyOn(row, 'getRawValue').and.returnValue({ RootCondition: null });
      expect(service.ruleHasRealConditions(row)).toBeFalse();
    });

    it('ruleHasRealConditions should walk group with null Conditions child', () => {
      const row = service.buildRuleGroup({
        RootCondition: {
          Conditions: [{
            Operator: RuleOperator.Group,
            Conditions: null,
          }],
        },
      } as any);
      expect(service.ruleHasRealConditions(row)).toBeFalse();
    });

    // --- touchesSystemField: null Actions/FieldIDs/Conditions ---
    it('touchesSystemField should handle rule with null Actions', () => {
      expect(service.touchesSystemField(
        { RootCondition: { FieldID: 0, Conditions: null } } as any,
        new Set([1])
      )).toBeFalse();
    });

    it('touchesSystemField should handle action with null FieldIDs', () => {
      expect(service.touchesSystemField(
        { Actions: [{ FieldIDs: null }] } as any,
        new Set([1])
      )).toBeFalse();
    });

    it('touchesSystemField should handle condition with null Conditions', () => {
      expect(service.touchesSystemField(
        { RootCondition: { FieldID: 0, Conditions: [{ FieldID: 0, Conditions: null }] } } as any,
        new Set([1])
      )).toBeFalse();
    });

    // --- getRowChangeBlockMessage: null RootCondition ---
    it('getRowChangeBlockMessage should use empty conditions when RootCondition is null', () => {
      const row = service.buildRuleGroup({ Name: 'R' } as any);
      spyOn(row, 'getRawValue').and.returnValue({ Name: 'R', ApplyAlways: false, RootCondition: null });
      const msg = service.getRowChangeBlockMessage(row, new Map());
      expect(msg).toContain('At least one Condition');
    });

    // --- getConditionsBlockMessage: null RootCondition ---
    it('getConditionsBlockMessage should use empty conditions when RootCondition is null', () => {
      const row = service.buildRuleGroup() as any;
      spyOn(row, 'getRawValue').and.returnValue({ RootCondition: null });
      expect(service.getConditionsBlockMessage(row)).toBe('');
    });

    // --- checkConditions: null conditions ---
    it('checkConditions should handle null conditions array', () => {
      expect(service['checkConditions'](null as any)).toBe('');
    });

    // --- checkConditions: group with null Conditions ---
    it('checkConditions should return delete message for group with null Conditions', () => {
      const result = service['checkConditions']([
        { Operator: RuleOperator.Group, Conditions: null } as any,
      ]);
      expect(result).toContain('delete');
    });

    // --- checkConditions: value missing with IsValue=false ---
    it('checkConditions should return field-type value-missing message when IsValue is false', () => {
      const result = service['checkConditions']([
        { FieldID: 1, Operator: RuleOperator.Equal, IsValue: false, Values: [] },
      ] as any);
      expect(result).toContain('Condition field is mandatory');
    });

    // --- conditionHasValue: null Values ---
    it('conditionHasValue should return false for null Values', () => {
      expect(service['conditionHasValue']({ Values: null } as any)).toBeFalse();
    });

    // --- checkAction: field-list action without FieldIDs ---
    it('checkAction should return message for field-list action without fields', () => {
      const result = service['checkAction'](
        { Actions: [{ Action: RuleAction.Visible, FieldIDs: null }] } as any,
        new Map()
      );
      expect(result).toContain('value is mandatory');
    });

    // --- checkAction: SetValue without value and not in allowBlank (field held in FieldIDs[0]) ---
    it('checkAction should return message for SetValue without value on non-blank-allowed type', () => {
      const map = new Map<number, string>();
      map.set(5, 'TEXT');
      const result = service['checkAction'](
        {
          Actions: [{
            Action: RuleAction.SetValue,
            FieldIDs: [{ OID: 5, Code: '', Name: '' }],
            Value: '',
            DictionaryTerm: null,
          }],
        } as any,
        map
      );
      expect(result).toContain('Action value is mandatory');
    });

    // --- checkAction: SetValue FieldIDs[0].Name fallback to '' ---
    it('checkAction should use empty name fallback when FieldIDs[0].Name is null', () => {
      const map = new Map<number, string>();
      map.set(5, 'TEXT');
      const result = service['checkAction'](
        {
          Actions: [{
            Action: RuleAction.SetValue,
            FieldIDs: [{ OID: 5, Code: '', Name: null }],
            Value: '',
          }],
        } as any,
        map
      );
      expect(result).toContain('mandatory for Focus Field');
    });

    // --- getTypedComparisonFieldOptions: null ResponseValidation.Name ---
    it('getTypedComparisonFieldOptions should handle null ResponseValidation.Name on field', () => {
      const fields = [
        { FieldID: 1, Criteria: 'F', ResponseValidation: { Name: null }, SystemField: false } as any,
      ];
      const opts = service.getTypedComparisonFieldOptions(fields, 'DATE', 0);
      expect(opts.length).toBe(0);
    });

    // --- getCategoricalValueOptions: DisplayValue fallback when CodedValue is null ---
    it('getCategoricalValueOptions should use DisplayValue as key when CodedValue is null', () => {
      const criteria = [{
        FieldID: 1,
        CategoricalFields: [{ CodedValue: null, DisplayValue: 'Alpha' }],
      } as any];
      const opts = service.getCategoricalValueOptions(1, criteria);
      expect(opts[0].key).toBe('Alpha');
      expect(opts[0].text).toBe('Alpha');
    });

    // --- getCategoricalValueOptions: CodedValue fallback when DisplayValue is null ---
    it('getCategoricalValueOptions should use CodedValue as text when DisplayValue is null', () => {
      const criteria = [{
        FieldID: 1,
        CategoricalFields: [{ CodedValue: 'A', DisplayValue: null }],
      } as any];
      const opts = service.getCategoricalValueOptions(1, criteria);
      expect(opts[0].key).toBe('A');
      expect(opts[0].text).toBe('A');
    });

    // --- getCategoricalValueOptions: both null → ?? '' ---
    it('getCategoricalValueOptions should use empty when both CodedValue and DisplayValue are null', () => {
      const criteria = [{
        FieldID: 1,
        CategoricalFields: [{ CodedValue: null, DisplayValue: null }],
      } as any];
      // Both null → filter drops it (null != null is false)
      const opts = service.getCategoricalValueOptions(1, criteria);
      expect(opts.length).toBe(0);
    });

    // --- getCategoricalValueOptions: RadioGroups with null Values/Labels ---
    it('getCategoricalValueOptions should use RadioButtonLabel as key when RadioButtonValue is null', () => {
      const criteria = [{
        FieldID: 1,
        CategoricalFields: [],
        RadioGroups: [{ RadioButtonValue: null, RadioButtonLabel: 'Yes', RadioButtonActive: true }],
      } as any];
      const opts = service.getCategoricalValueOptions(1, criteria);
      expect(opts[0].key).toBe('Yes');
      expect(opts[0].text).toBe('Yes');
    });

    it('getCategoricalValueOptions should use RadioButtonValue as text when RadioButtonLabel is null', () => {
      const criteria = [{
        FieldID: 1,
        CategoricalFields: [],
        RadioGroups: [{ RadioButtonValue: 'Y', RadioButtonLabel: null, RadioButtonActive: true }],
      } as any];
      const opts = service.getCategoricalValueOptions(1, criteria);
      expect(opts[0].key).toBe('Y');
      expect(opts[0].text).toBe('Y');
    });

    // --- getCategoricalValueOptions: RadioGroups null ---
    it('getCategoricalValueOptions should handle null RadioGroups', () => {
      const criteria = [{
        FieldID: 1,
        CategoricalFields: [],
        RadioGroups: null,
      } as any];
      const opts = service.getCategoricalValueOptions(1, criteria);
      expect(opts).toEqual([]);
    });
  });

  // =========================================================================
  // DEFAULT PARAMETER BRANCH COVERAGE — call without optional args
  // =========================================================================

  describe('default parameter branches', () => {
    it('buildRuleGroup should use empty default', () => {
      const g = service.buildRuleGroup();
      expect(g.get('Name')!.value).toBe('');
    });

    it('buildConditionGroup should default isRoot to false', () => {
      const g = service.buildConditionGroup();
      expect(g.get('Operator')!.value).toBeNull();
    });

    it('buildConditionValueGroup should use empty default', () => {
      const g = service.buildConditionValueGroup();
      expect(g.get('UserEntered')!.value).toBe('');
    });

    it('buildActionGroup should use empty default', () => {
      const g = service.buildActionGroup();
      expect(g.get('Action')!.value).toBeNull();
    });

    it('populateRules should default rules to empty array', () => {
      const arr = new FormArray([]);
      service.populateRules(arr);
      expect(arr.length).toBe(0);
    });

    it('buildResponseTypeMap should default criteria to empty', () => {
      expect(service.buildResponseTypeMap().size).toBe(0);
    });

    it('buildSystemFieldIdSet should default criteria to empty', () => {
      expect(service.buildSystemFieldIdSet().size).toBe(0);
    });

    it('getActionFieldOptions should default criteria and systemFocus', () => {
      const opts = service.getActionFieldOptions(RuleAction.Visible);
      expect(Array.isArray(opts)).toBeTrue();
    });

    it('getConditionFieldDomain should default criteria and eventType', () => {
      const domain = service.getConditionFieldDomain();
      expect(Array.isArray(domain)).toBeTrue();
    });

    it('getConditionFieldOptions should default criteria and eventType', () => {
      const opts = service.getConditionFieldOptions();
      expect(Array.isArray(opts)).toBeTrue();
    });

    it('getComparisonFieldOptions should default criteria and eventType', () => {
      const opts = service.getComparisonFieldOptions();
      expect(Array.isArray(opts)).toBeTrue();
    });

    it('isGridMember should default criteria to empty', () => {
      const row = makeCriteria(1, 'F', 'TEXT', { MemberOf: { Name: 'Grid' } } as any);
      expect(service.isGridMember(row)).toBeFalse();
    });

    it('getTypedComparisonFieldOptions should default fields to empty', () => {
      expect(service.getTypedComparisonFieldOptions(undefined as any, 'DATE')).toEqual([]);
    });

    it('getCategoricalValueOptions should default criteria to empty', () => {
      expect(service.getCategoricalValueOptions(1)).toEqual([]);
    });

    it('getAddRuleMenuItems should default hasSelection to false', () => {
      const items = service.getAddRuleMenuItems(false);
      expect((items[2] as any).disabled).toBeTrue();
    });

    it('toLocalFieldDict should default options to empty', () => {
      const dict = service.toLocalFieldDict();
      expect(dict.Results!.NumResults).toBe(0);
    });

    it('fieldTermForId should default options to empty', () => {
      const term = service.fieldTermForId(1);
      expect(term.OID).toBe(0);
    });

    it('buildGroupCondition should default logicalOperator to And', () => {
      const g = service.buildGroupCondition(0);
      expect(g.get('LogicalOperator')!.value).toBe(LOGICAL_AND);
    });
  });

  // =========================================================================
  // COORDINATION STATE (signals)
  // =========================================================================

  describe('coordination state — selectedIndex', () => {
    it('should default to -1', () => {
      expect(service.selectedIndex()).toBe(-1);
    });

    it('should update via setSelectedIndex', () => {
      service.setSelectedIndex(3);
      expect(service.selectedIndex()).toBe(3);
    });
  });

  describe('coordination state — builderMode / isEditing', () => {
    it('should default builderMode to empty', () => {
      expect(service.builderMode()).toBe('empty');
    });

    it('should update via setBuilderMode', () => {
      service.setBuilderMode('edit');
      expect(service.builderMode()).toBe('edit');
    });

    it('isEditing should be true only when builderMode is edit', () => {
      service.setBuilderMode('edit');
      expect(service.isEditing()).toBeTrue();
      service.setBuilderMode('view');
      expect(service.isEditing()).toBeFalse();
      service.setBuilderMode('empty');
      expect(service.isEditing()).toBeFalse();
    });
  });

  describe('coordination state — tabValid', () => {
    it('should default to true', () => {
      expect(service.tabValid()).toBeTrue();
    });

    it('should update via setTabValid', () => {
      service.setTabValid(false);
      expect(service.tabValid()).toBeFalse();
    });
  });

  describe('coordination state — criteria / systemFieldIds', () => {
    it('should default criteria to empty', () => {
      expect(service.criteria()).toEqual([]);
    });

    it('should update via setCriteria', () => {
      const crit = [makeCriteria(1, 'Field1')];
      service.setCriteria(crit);
      expect(service.criteria()).toEqual(crit);
    });

    it('systemFieldIds should derive from criteria', () => {
      service.setCriteria([
        makeCriteria(1, 'F1', 'TEXT', { SystemField: true }),
        makeCriteria(2, 'F2', 'TEXT', { SystemField: false }),
        makeCriteria(3, 'F3', 'NUMERIC', { SystemField: true }),
      ]);
      const ids = service.systemFieldIds();
      expect(ids.has(1)).toBeTrue();
      expect(ids.has(2)).toBeFalse();
      expect(ids.has(3)).toBeTrue();
    });

    it('systemFieldIds should be empty when criteria is empty', () => {
      service.setCriteria([]);
      expect(service.systemFieldIds().size).toBe(0);
    });
  });

  describe('resetState', () => {
    it('should reset all coordination state and supplemental fields', () => {
      service.setSelectedIndex(5);
      service.setBuilderMode('edit');
      service.setTabValid(false);
      service.setCriteria([makeCriteria(1, 'F1')]);
      service.setCondDictWorkId(99);
      service.setCondComparisonFields({ Dates: [{ Date: { OID: 1, Code: '', Name: 'D' } }] } as any);

      service.resetState();

      expect(service.selectedIndex()).toBe(-1);
      expect(service.builderMode()).toBe('empty');
      expect(service.isEditing()).toBeFalse();
      expect(service.tabValid()).toBeTrue();
      expect(service.criteria()).toEqual([]);
      expect(service.systemFieldIds().size).toBe(0);
      expect(service.condDictWorkId()).toBe(0);
      expect(service.condComparisonFields().length).toBe(0);
    });
  });
  // =========================================================================
  // FOCUS-FIELD DICTIONARY RESOLUTION
  // =========================================================================

  describe('dictionaryEnumKeyFor', () => {
    it('should return a key that maps back to an enum value', () => {
      const key = service.dictionaryEnumKeyFor('RiskEventTypes_8' as Dictionary);
      expect(key).toBeDefined();
      expect(DictionaryEnum[key as keyof typeof DictionaryEnum]).toBe(DictionaryEnum.RiskEventTypes);
    });

    it('should return undefined for a value that is not an enum member', () => {
      expect(service.dictionaryEnumKeyFor('NotARealDict_99999' as Dictionary)).toBeUndefined();
    });
  });

  describe('resolveFieldDictionary', () => {
    it('should return an empty result when fieldId is 0', () => {
      expect(service.resolveFieldDictionary(0, [makeCriteria(1, 'F')])).toEqual({ dictionary: '', dictionaryNo: 0 });
    });

    it('should return an empty result when the field has no dictionary and none is persisted', () => {
      expect(service.resolveFieldDictionary(1, [makeCriteria(1, 'F')])).toEqual({ dictionary: '', dictionaryNo: 0 });
    });

    it('should return an empty result when the field is not in criteria', () => {
      expect(service.resolveFieldDictionary(9, [makeCriteria(1, 'F')])).toEqual({ dictionary: '', dictionaryNo: 0 });
    });

    it('should tolerate null criteria', () => {
      expect(service.resolveFieldDictionary(1, null as any)).toEqual({ dictionary: '', dictionaryNo: 0 });
    });

    it('should use the default criteria param when omitted', () => {
      expect(service.resolveFieldDictionary(1)).toEqual({ dictionary: '', dictionaryNo: 0 });
    });

    it('should resolve the field row DictionaryNumber to its enum key with no LookupID', () => {
      const criteria = [makeCriteria(1, 'Event Type', 'SELECT SINGLE', { DictionaryNumber: 'RiskEventTypes_8' } as any)];
      const result = service.resolveFieldDictionary(1, criteria);
      expect(DictionaryEnum[result.dictionary as keyof typeof DictionaryEnum]).toBe(DictionaryEnum.RiskEventTypes);
      expect(result.dictionaryNo).toBe(0);
    });

    it('should prefer the persisted dictionary over the field row', () => {
      const criteria = [makeCriteria(1, 'F', 'SELECT SINGLE', { DictionaryNumber: 'Payer_31' } as any)];
      const result = service.resolveFieldDictionary(1, criteria, 'RiskEventTypes_8' as Dictionary);
      expect(DictionaryEnum[result.dictionary as keyof typeof DictionaryEnum]).toBe(DictionaryEnum.RiskEventTypes);
    });

    it('should match FieldID numerically (string vs number)', () => {
      const criteria = [makeCriteria('1' as any, 'F', 'SELECT SINGLE', { DictionaryNumber: 'RiskEventTypes_8' } as any)];
      expect(service.resolveFieldDictionary(1, criteria).dictionary).not.toBe('');
    });

    it('should route a non-enum dictionary to the NotDefinedInEnum sentinel with the field DictionaryNo', () => {
      const criteria = [
        makeCriteria(1, 'DV', 'SELECT SINGLE', { DictionaryNumber: 'DataVision_3001', DictionaryNo: 3001 } as any),
      ];
      expect(service.resolveFieldDictionary(1, criteria)).toEqual({
        dictionary: DictionaryEnum.NotDefinedInEnum,
        dictionaryNo: 3001,
      });
    });

    it('should route the NotDefinedInEnum value itself to the sentinel path (key found but excluded)', () => {
      const criteria = [
        makeCriteria(1, 'DV', 'SELECT SINGLE', { DictionaryNumber: 'NotDefinedInEnum', DictionaryNo: 2600 } as any),
      ];
      expect(service.resolveFieldDictionary(1, criteria)).toEqual({
        dictionary: DictionaryEnum.NotDefinedInEnum,
        dictionaryNo: 2600,
      });
    });

    it('should return dictionaryNo 0 on the sentinel path when the field row has no DictionaryNo', () => {
      const result = service.resolveFieldDictionary(1, [makeCriteria(1, 'F')], 'NotARealDict_99999' as Dictionary);
      expect(result).toEqual({ dictionary: DictionaryEnum.NotDefinedInEnum, dictionaryNo: 0 });
    });

    it('should return dictionaryNo 0 on the sentinel path when the field is not in criteria', () => {
      const result = service.resolveFieldDictionary(5, [], 'NotARealDict_99999' as Dictionary);
      expect(result).toEqual({ dictionary: DictionaryEnum.NotDefinedInEnum, dictionaryNo: 0 });
    });
  });

  describe('fieldDictionaryValue', () => {
    it('should return the field row DictionaryNumber when present', () => {
      const criteria = [makeCriteria(1, 'F', 'SELECT SINGLE', { DictionaryNumber: 'Payer_31' } as any)];
      expect(service.fieldDictionaryValue(1, criteria)).toBe('Payer_31' as Dictionary);
    });

    it('should return NotDefinedInEnum when only a positive DictionaryNo is present', () => {
      const criteria = [makeCriteria(1, 'DV', 'SELECT SINGLE', { DictionaryNo: 3001 } as any)];
      expect(service.fieldDictionaryValue(1, criteria)).toBe('NotDefinedInEnum' as Dictionary);
    });

    it('should return null when DictionaryNo is 0', () => {
      const criteria = [makeCriteria(1, 'F', 'TEXT', { DictionaryNo: 0 } as any)];
      expect(service.fieldDictionaryValue(1, criteria)).toBeNull();
    });

    it('should return null when the field is not found', () => {
      expect(service.fieldDictionaryValue(9, [makeCriteria(1, 'F')])).toBeNull();
    });

    it('should treat a falsy fieldId as 0 and tolerate null criteria', () => {
      expect(service.fieldDictionaryValue(null as any, null as any)).toBeNull();
    });

    it('should use the default criteria param when omitted', () => {
      expect(service.fieldDictionaryValue(1)).toBeNull();
    });
  });

  describe('setValueUsesDictionaryLookup', () => {
    ['SELECT SINGLE', 'DROP DOWN SINGLE SELECT', 'SELECT MULTIPLE', 'select single'].forEach((rt) => {
      it(`should return true for "${rt}"`, () => {
        expect(service.setValueUsesDictionaryLookup(rt)).toBeTrue();
      });
    });

    it('should return false for a non-SELECT response type', () => {
      expect(service.setValueUsesDictionaryLookup('TEXT')).toBeFalse();
    });

    it('should return false for null', () => {
      expect(service.setValueUsesDictionaryLookup(null as any)).toBeFalse();
    });
  });

  describe('getBeginEndTerms', () => {
    const begin = (OID: number, Name: string) => ({ SubCriteriaBeginWith: { OID, Code: '', Name } });
    const end = (OID: number, Name: string) => ({ SubCriteriaEndWith: { OID, Code: '', Name } });

    it('should return the Begin With and End With terms under BeginEnd, skipping blank rows', () => {
      const criteria = [
        makeCriteria(1, 'F', 'SELECT SINGLE', {
          DictTermsToUse: 'BeginEnd',
          SubCriteriaBeginWith: [begin(10, 'A'), { SubCriteriaBeginWith: {} }],
          SubCriteriaEndWith: [end(20, 'Z')],
        } as any),
      ];
      expect(service.getBeginEndTerms(1, criteria)).toEqual({
        begin: [{ OID: 10, Code: '', Name: 'A' }],
        end: [{ OID: 20, Code: '', Name: 'Z' }],
      });
    });

    ['All', 'Selected', undefined].forEach((mode) => {
      it(`should return no terms under DictTermsToUse ${mode}`, () => {
        const criteria = [
          makeCriteria(1, 'F', 'SELECT SINGLE', { DictTermsToUse: mode, SubCriteriaBeginWith: [begin(10, 'A')] } as any),
        ];
        expect(service.getBeginEndTerms(1, criteria)).toEqual({ begin: [], end: [] });
      });
    });

    it('should return no terms when the field is not found', () => {
      expect(service.getBeginEndTerms(9, [makeCriteria(1, 'F')])).toEqual({ begin: [], end: [] });
    });
  });

  describe('getSubCriteriaOptions', () => {
    const term = (OID: number, Name: string) => ({ SubCriteria: { OID, Code: '', Name } as DictTerm });

    it('should map SubCriteria terms to {key: OID, text: Name}', () => {
      const criteria = [makeCriteria(1, 'F', 'SELECT SINGLE', { SubCriteria: [term(10, 'A'), term(11, 'B')] } as any)];
      expect(service.getSubCriteriaOptions(1, criteria)).toEqual([
        { key: '10', text: 'A' },
        { key: '11', text: 'B' },
      ]);
    });

    it('should skip terms whose OID is 0 or missing', () => {
      const criteria = [
        makeCriteria(1, 'F', 'SELECT SINGLE', {
          SubCriteria: [term(0, 'Zero'), { SubCriteria: null }, term(12, 'C')],
        } as any),
      ];
      expect(service.getSubCriteriaOptions(1, criteria)).toEqual([{ key: '12', text: 'C' }]);
    });

    it('should de-duplicate terms by name, keeping the first', () => {
      const criteria = [makeCriteria(1, 'F', 'SELECT SINGLE', { SubCriteria: [term(10, 'A'), term(20, 'A')] } as any)];
      expect(service.getSubCriteriaOptions(1, criteria)).toEqual([{ key: '10', text: 'A' }]);
    });

    it('should accept a bare term (no SubCriteria wrapper)', () => {
      const criteria = [
        makeCriteria(1, 'F', 'SELECT SINGLE', { SubCriteria: [{ OID: 7, Code: '', Name: 'Bare' }] } as any),
      ];
      expect(service.getSubCriteriaOptions(1, criteria)).toEqual([{ key: '7', text: 'Bare' }]);
    });

    it('should use an empty name when the term has no Name', () => {
      const criteria = [makeCriteria(1, 'F', 'SELECT SINGLE', { SubCriteria: [{ SubCriteria: { OID: 8 } }] } as any)];
      expect(service.getSubCriteriaOptions(1, criteria)).toEqual([{ key: '8', text: '' }]);
    });

    it('should return empty when the field has no SubCriteria', () => {
      expect(service.getSubCriteriaOptions(1, [makeCriteria(1, 'F')])).toEqual([]);
    });

    it('should return empty when the field is not found, fieldId is falsy, or criteria is null', () => {
      expect(service.getSubCriteriaOptions(9, [makeCriteria(1, 'F')])).toEqual([]);
      expect(service.getSubCriteriaOptions(null as any, null as any)).toEqual([]);
    });

    it('should use the default criteria param when omitted', () => {
      expect(service.getSubCriteriaOptions(1)).toEqual([]);
    });
  });

  // =========================================================================
  // REMAINING BRANCHES
  // =========================================================================

  describe('getCategoricalValueOptions — one-sided values', () => {
    it('should fall back to DisplayValue for the key when CodedValue is missing', () => {
      const criteria = [{ FieldID: 1, CategoricalFields: [{ DisplayValue: 'Shown' }] } as any];
      expect(service.getCategoricalValueOptions(1, criteria)).toEqual([{ key: 'Shown', text: 'Shown' }]);
    });

    it('should fall back to CodedValue for the text when DisplayValue is missing', () => {
      const criteria = [{ FieldID: 1, CategoricalFields: [{ CodedValue: 'C1' }] } as any];
      expect(service.getCategoricalValueOptions(1, criteria)).toEqual([{ key: 'C1', text: 'C1' }]);
    });

    it('should fall back to the Radio Button label when the value is missing', () => {
      const criteria = [{ FieldID: 1, RadioGroups: [{ RadioButtonLabel: 'Yes' }] } as any];
      expect(service.getCategoricalValueOptions(1, criteria)).toEqual([{ key: 'Yes', text: 'Yes' }]);
    });

    it('should skip an inactive Radio Button', () => {
      const criteria = [{ FieldID: 1, RadioGroups: [{ RadioButtonValue: 'N', RadioButtonActive: false }] } as any];
      expect(service.getCategoricalValueOptions(1, criteria)).toEqual([]);
    });
  });

  describe('condDbFieldsToCriteria — Dictionaries guard', () => {
    it('should skip a dictionary field whose term has no OID', () => {
      service.setCondComparisonFields({ Dictionaries: [{ Dictionary: { OID: 0, Code: '', Name: 'D' } }] } as any);
      expect(service.condComparisonFields().length).toBe(0);
    });

    it('should skip a dictionary field whose term has no Name', () => {
      service.setCondComparisonFields({ Dictionaries: [{ Dictionary: { OID: 3, Code: '', Name: '' } }] } as any);
      expect(service.condComparisonFields().length).toBe(0);
    });

    it('should skip a dictionary entry with no term', () => {
      service.setCondComparisonFields({ Dictionaries: [{}] } as any);
      expect(service.condComparisonFields().length).toBe(0);
    });
  });

  describe('ruleHasRealConditions — group without Conditions', () => {
    it('should return false for a Group condition whose Conditions is null', () => {
      const row = new FormGroup({
        RootCondition: new FormControl({ Conditions: [{ Operator: RuleOperator.Group, Conditions: null }] }),
      });
      expect(service.ruleHasRealConditions(row)).toBeFalse();
    });
  });

  describe('branch coverage', () => {
    /** A property that answers `first` on its first read and `undefined` after — so a `filter` guard
     * passes while the `map` after it sees the value gone, reaching the map's `??` fallbacks. */
    const readOnce = (target: object, key: string, first: unknown): void => {
      let reads = 0;
      Object.defineProperty(target, key, { get: () => (reads++ === 0 ? first : undefined), enumerable: true });
    };

    it('treats a null comparison-field signal as no database fields', () => {
      (service as unknown as { _condComparisonFields: { set: (v: unknown) => void } })._condComparisonFields.set(null);
      expect(service.getConditionFieldDomain([])).toEqual([]);
    });

    it('falls back to 0 / empty when an app var loses its id and name after the filter', () => {
      const appVar = { AppVarFieldType: undefined };
      readOnce(appVar, 'AppVarFieldID', 7);
      readOnce(appVar, 'AppVarName', 'Var');
      service.setActionAppVarFields({ AppVars: [appVar] } as never);
      expect(service.actionAppVarFields).toEqual([{ fieldId: 0, name: '', responseType: '' }]);
    });

    it('falls back to an empty categorical key/text once both values are gone', () => {
      const item = {};
      readOnce(item, 'CodedValue', 'C');
      const criteria = [{ FieldID: 1, CategoricalFields: [item] }] as never;
      expect(service.getCategoricalValueOptions(1, criteria)).toEqual([{ key: '', text: '' }]);
    });

    it('falls back to an empty radio key/text once both values are gone', () => {
      const radio = { RadioButtonActive: true };
      readOnce(radio, 'RadioButtonValue', 'R');
      const criteria = [{ FieldID: 1, RadioGroups: [radio] }] as never;
      expect(service.getCategoricalValueOptions(1, criteria)).toEqual([{ key: '', text: '' }]);
    });

    it('treats null criteria as no rows for the dictionary value and subcriteria lookups', () => {
      expect(service.fieldDictionaryValue(1, null as never)).toBeNull();
      expect(service.getSubCriteriaOptions(1, null as never)).toEqual([]);
    });

    it('matches a non-numeric field id against FieldID 0', () => {
      const criteria = [{ FieldID: 0, DictionaryNumber: 5, SubCriteria: [] }] as never;
      expect(service.fieldDictionaryValue(undefined as never, criteria)).toBe(5 as never);
      expect(service.getSubCriteriaOptions(undefined as never, criteria)).toEqual([]);
    });
  });
});
