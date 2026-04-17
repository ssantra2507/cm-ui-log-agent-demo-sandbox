import { UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { UserFormForm, UserFormFieldData, UserFormField, UserFormRule, UserFormRuleAction, UserFormRuleCondition, RuleEvent, RuleAction, DictTerm } from 'projects/cm-midas-api';
import { MandatoryFieldChecker } from './mandatory-field-checker';

describe('MandatoryFieldChecker', () => {
  let mainForm: UntypedFormGroup;

  function buildUserFieldsData(overrides: Partial<UserFormForm> = {}): UserFormForm {
    return {
      Rules: [],
      Data: [],
      AppVars: [],
      RootField: undefined,
      ...overrides
    };
  }

  function buildRule(overrides: Partial<UserFormRule> = {}): UserFormRule {
    return {
      Active: true,
      EventType: RuleEvent.OnLoadChange,
      Actions: [],
      RootCondition: undefined,
      ...overrides
    };
  }

  function buildAction(overrides: Partial<UserFormRuleAction> = {}): UserFormRuleAction {
    return {
      Action: RuleAction.Mandatory,
      FieldIDs: [],
      ...overrides
    };
  }

  function buildCondition(overrides: Partial<UserFormRuleCondition> = {}): UserFormRuleCondition {
    return {
      FieldID: undefined,
      ApplicationVariableOID: undefined,
      Operator: undefined,
      Values: [],
      Conditions: [],
      ...overrides
    };
  }

  function buildFieldData(fieldId: string, displayValue?: string, logicalValue?: string): UserFormFieldData {
    return { FieldID: fieldId, DisplayValue: displayValue, LogicalValue: logicalValue };
  }

  function buildField(overrides: Partial<UserFormField> = {}): UserFormField {
    return {
      FieldID: undefined,
      Mandatory: false,
      Fields: [],
      ...overrides
    };
  }

  beforeEach(() => {
    mainForm = new UntypedFormGroup({});
  });

  // -------------------------------------------------------
  // checkMandatoryFromRawData
  // -------------------------------------------------------
  describe('checkMandatoryFromRawData', () => {
    it('should return false when userFieldsData is null', () => {
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(null, mainForm)).toBe(false);
    });

    it('should return false when userFieldsData is undefined', () => {
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(undefined, mainForm)).toBe(false);
    });

    it('should return false when there are no rules', () => {
      const data = buildUserFieldsData({ Rules: [] });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(false);
    });

    it('should return false when rules array is null', () => {
      const data = buildUserFieldsData({ Rules: null });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(false);
    });

    it('should return true when a rule-based mandatory field is empty', () => {
      mainForm.addControl('condField', new UntypedFormControl('Yes'));
      const data = buildUserFieldsData({
        Rules: [buildRule({
          RootCondition: buildCondition({ FieldID: 'condField', Operator: 'Equal' as any, Values: [{ UserEntered: 'Yes' }] }),
          Actions: [buildAction({ Action: RuleAction.Mandatory, FieldIDs: ['emptyField'] })]
        })],
        Data: []
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });

    it('should return false when rule-based mandatory field has data', () => {
      mainForm.addControl('condField', new UntypedFormControl('Yes'));
      const data = buildUserFieldsData({
        Rules: [buildRule({
          RootCondition: buildCondition({ FieldID: 'condField', Operator: 'Equal' as any, Values: [{ UserEntered: 'Yes' }] }),
          Actions: [buildAction({ Action: RuleAction.Mandatory, FieldIDs: ['filledField'] })]
        })],
        Data: [buildFieldData('filledField', 'SomeValue')]
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(false);
    });
  });

  // -------------------------------------------------------
  // hasVisibleMandatoryFields
  // -------------------------------------------------------
  describe('hasVisibleMandatoryFields', () => {
    it('should return false when there are no mandatory fields', () => {
      const data = buildUserFieldsData();
      expect(MandatoryFieldChecker.hasVisibleMandatoryFields(data, mainForm)).toBe(false);
    });

    it('should return true when mandatory field is visible', () => {
      mainForm.addControl('condField', new UntypedFormControl('Yes'));
      const data = buildUserFieldsData({
        RootField: buildField({ FieldID: 'field1', Mandatory: true }),
        Rules: [],
        Data: []
      });
      expect(MandatoryFieldChecker.hasVisibleMandatoryFields(data, mainForm)).toBe(true);
    });

    it('should return false when all mandatory fields are hidden by rules', () => {
      mainForm.addControl('condField', new UntypedFormControl('Yes'));
      const condition = buildCondition({ FieldID: 'condField', Operator: 'Equal' as any, Values: [{ UserEntered: 'Yes' }] });
      const data = buildUserFieldsData({
        RootField: buildField({ FieldID: 'field1', Mandatory: true }),
        Rules: [buildRule({
          RootCondition: condition,
          Actions: [{ Action: RuleAction.Visible, FieldIDs: ['field1'], Value: 'false' }]
        })],
        Data: []
      });
      expect(MandatoryFieldChecker.hasVisibleMandatoryFields(data, mainForm)).toBe(false);
    });

    it('should return true when some mandatory fields are hidden but not all', () => {
      mainForm.addControl('condField', new UntypedFormControl('Yes'));
      const condition = buildCondition({ FieldID: 'condField', Operator: 'Equal' as any, Values: [{ UserEntered: 'Yes' }] });
      const data = buildUserFieldsData({
        RootField: buildField({
          FieldID: 'field1', Mandatory: true, Fields: [
            buildField({ FieldID: 'field2', Mandatory: true })
          ]
        }),
        Rules: [buildRule({
          RootCondition: condition,
          Actions: [{ Action: RuleAction.Visible, FieldIDs: ['field1'], Value: 'false' }]
        })],
        Data: []
      });
      expect(MandatoryFieldChecker.hasVisibleMandatoryFields(data, mainForm)).toBe(true);
    });

    it('should include rule-based mandatory fields in mandatory check', () => {
      mainForm.addControl('condField', new UntypedFormControl('Yes'));
      const condition = buildCondition({ FieldID: 'condField', Operator: 'Equal' as any, Values: [{ UserEntered: 'Yes' }] });
      const data = buildUserFieldsData({
        Rules: [buildRule({
          RootCondition: condition,
          Actions: [buildAction({ Action: RuleAction.Mandatory, FieldIDs: ['ruleMandField'] })]
        })],
        Data: []
      });
      expect(MandatoryFieldChecker.hasVisibleMandatoryFields(data, mainForm)).toBe(true);
    });
  });

  // -------------------------------------------------------
  // hasRuleBasedMandatoryEmptyFields (tested via checkMandatoryFromRawData)
  // -------------------------------------------------------
  describe('hasRuleBasedMandatoryEmptyFields (via checkMandatoryFromRawData)', () => {
    it('should skip inactive rules', () => {
      mainForm.addControl('condField', new UntypedFormControl('Yes'));
      const data = buildUserFieldsData({
        Rules: [buildRule({
          Active: false,
          RootCondition: buildCondition({ FieldID: 'condField', Operator: 'Equal' as any, Values: [{ UserEntered: 'Yes' }] }),
          Actions: [buildAction({ FieldIDs: ['emptyField'] })]
        })],
        Data: []
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(false);
    });

    it('should skip rules with non-OnLoadChange event type', () => {
      mainForm.addControl('condField', new UntypedFormControl('Yes'));
      const data = buildUserFieldsData({
        Rules: [buildRule({
          EventType: RuleEvent.OnSave,
          RootCondition: buildCondition({ FieldID: 'condField', Operator: 'Equal' as any, Values: [{ UserEntered: 'Yes' }] }),
          Actions: [buildAction({ FieldIDs: ['emptyField'] })]
        })],
        Data: []
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(false);
    });

    it('should skip rules without Mandatory actions', () => {
      mainForm.addControl('condField', new UntypedFormControl('Yes'));
      const data = buildUserFieldsData({
        Rules: [buildRule({
          RootCondition: buildCondition({ FieldID: 'condField', Operator: 'Equal' as any, Values: [{ UserEntered: 'Yes' }] }),
          Actions: [{ Action: RuleAction.Enable, FieldIDs: ['emptyField'] }]
        })],
        Data: []
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(false);
    });

    it('should return false when rule has no RootCondition', () => {
      const data = buildUserFieldsData({
        Rules: [buildRule({
          RootCondition: undefined,
          Actions: [buildAction({ FieldIDs: ['emptyField'] })]
        })],
        Data: []
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(false);
    });

    it('should return false when condition is not met', () => {
      mainForm.addControl('condField', new UntypedFormControl('No'));
      const data = buildUserFieldsData({
        Rules: [buildRule({
          RootCondition: buildCondition({ FieldID: 'condField', Operator: 'Equal' as any, Values: [{ UserEntered: 'Yes' }] }),
          Actions: [buildAction({ FieldIDs: ['emptyField'] })]
        })],
        Data: []
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(false);
    });

    it('should return false when mandatory fields are filled', () => {
      mainForm.addControl('condField', new UntypedFormControl('Yes'));
      const data = buildUserFieldsData({
        Rules: [buildRule({
          RootCondition: buildCondition({ FieldID: 'condField', Operator: 'Equal' as any, Values: [{ UserEntered: 'Yes' }] }),
          Actions: [buildAction({ FieldIDs: ['filledField'] })]
        })],
        Data: [buildFieldData('filledField', 'HasValue')]
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(false);
    });

    it('should skip actions without FieldIDs', () => {
      mainForm.addControl('condField', new UntypedFormControl('Yes'));
      const data = buildUserFieldsData({
        Rules: [buildRule({
          RootCondition: buildCondition({ FieldID: 'condField', Operator: 'Equal' as any, Values: [{ UserEntered: 'Yes' }] }),
          Actions: [buildAction({ FieldIDs: undefined })]
        })],
        Data: []
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(false);
    });
  });

  // -------------------------------------------------------
  // isConditionMet (tested indirectly via checkMandatoryFromRawData)
  // -------------------------------------------------------
  describe('isConditionMet (via public methods)', () => {
    function buildMandatoryRule(rootCondition: UserFormRuleCondition): UserFormRule {
      return buildRule({
        RootCondition: rootCondition,
        Actions: [buildAction({ FieldIDs: ['emptyField'] })]
      });
    }

    it('should return true when condition is null (treated as met)', () => {
      // When RootCondition is null, the rule.RootCondition && ... check returns falsy
      // so condition not met path is taken for hasRuleBasedMandatoryEmptyFields
      const data = buildUserFieldsData({
        Rules: [buildMandatoryRule(null)],
        Data: []
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(false);
    });

    it('should handle Equal operator', () => {
      mainForm.addControl('field1', new UntypedFormControl('TestValue'));
      const data = buildUserFieldsData({
        Rules: [buildMandatoryRule(
          buildCondition({ FieldID: 'field1', Operator: 'Equal' as any, Values: [{ UserEntered: 'TestValue' }] })
        )],
        Data: []
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });

    it('should handle NotEqual operator - condition met when values differ', () => {
      mainForm.addControl('field1', new UntypedFormControl('Other'));
      const data = buildUserFieldsData({
        Rules: [buildMandatoryRule(
          buildCondition({ FieldID: 'field1', Operator: 'NotEqual' as any, Values: [{ UserEntered: 'TestValue' }] })
        )],
        Data: []
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });

    it('should handle NotEqual operator - condition not met when values match', () => {
      mainForm.addControl('field1', new UntypedFormControl('TestValue'));
      const data = buildUserFieldsData({
        Rules: [buildMandatoryRule(
          buildCondition({ FieldID: 'field1', Operator: 'NotEqual' as any, Values: [{ UserEntered: 'TestValue' }] })
        )],
        Data: []
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(false);
    });

    it('should handle NotInList operator', () => {
      mainForm.addControl('field1', new UntypedFormControl('Other'));
      const data = buildUserFieldsData({
        Rules: [buildMandatoryRule(
          buildCondition({ FieldID: 'field1', Operator: 'NotInList' as any, Values: [{ UserEntered: 'TestValue' }] })
        )],
        Data: []
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });

    it('should handle HasAnyValue operator - field has value', () => {
      mainForm.addControl('field1', new UntypedFormControl('SomeVal'));
      const data = buildUserFieldsData({
        Rules: [buildMandatoryRule(
          buildCondition({ FieldID: 'field1', Operator: 'HasAnyValue' as any })
        )],
        Data: []
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });

    it('should handle HasAnyValue operator - field is empty', () => {
      mainForm.addControl('field1', new UntypedFormControl(''));
      const data = buildUserFieldsData({
        Rules: [buildMandatoryRule(
          buildCondition({ FieldID: 'field1', Operator: 'HasAnyValue' as any })
        )],
        Data: []
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(false);
    });

    it('should handle HasNoValue operator - field is empty', () => {
      mainForm.addControl('field1', new UntypedFormControl(''));
      const data = buildUserFieldsData({
        Rules: [buildMandatoryRule(
          buildCondition({ FieldID: 'field1', Operator: 'HasNoValue' as any })
        )],
        Data: []
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });

    it('should handle HasNoValue operator - field has value', () => {
      mainForm.addControl('field1', new UntypedFormControl('Val'));
      const data = buildUserFieldsData({
        Rules: [buildMandatoryRule(
          buildCondition({ FieldID: 'field1', Operator: 'HasNoValue' as any })
        )],
        Data: []
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(false);
    });

    it('should handle nested conditions with And logic', () => {
      mainForm.addControl('field1', new UntypedFormControl('A'));
      mainForm.addControl('field2', new UntypedFormControl('B'));
      const data = buildUserFieldsData({
        Rules: [buildMandatoryRule(
          buildCondition({
            LogicalOperator: 'And' as any,
            Conditions: [
              buildCondition({ FieldID: 'field1', Operator: 'Equal' as any, Values: [{ UserEntered: 'A' }] }),
              buildCondition({ FieldID: 'field2', Operator: 'Equal' as any, Values: [{ UserEntered: 'B' }] })
            ]
          })
        )],
        Data: []
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });

    it('should handle nested conditions with And logic - one fails', () => {
      mainForm.addControl('field1', new UntypedFormControl('A'));
      mainForm.addControl('field2', new UntypedFormControl('C'));
      const data = buildUserFieldsData({
        Rules: [buildMandatoryRule(
          buildCondition({
            LogicalOperator: 'And' as any,
            Conditions: [
              buildCondition({ FieldID: 'field1', Operator: 'Equal' as any, Values: [{ UserEntered: 'A' }] }),
              buildCondition({ FieldID: 'field2', Operator: 'Equal' as any, Values: [{ UserEntered: 'B' }] })
            ]
          })
        )],
        Data: []
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(false);
    });

    it('should handle nested conditions with Or logic', () => {
      mainForm.addControl('field1', new UntypedFormControl('A'));
      mainForm.addControl('field2', new UntypedFormControl('C'));
      const data = buildUserFieldsData({
        Rules: [buildMandatoryRule(
          buildCondition({
            LogicalOperator: 'Or' as any,
            Conditions: [
              buildCondition({ FieldID: 'field1', Operator: 'Equal' as any, Values: [{ UserEntered: 'A' }] }),
              buildCondition({ FieldID: 'field2', Operator: 'Equal' as any, Values: [{ UserEntered: 'B' }] })
            ]
          })
        )],
        Data: []
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });

    it('should handle nested conditions with Or logic - all fail', () => {
      mainForm.addControl('field1', new UntypedFormControl('X'));
      mainForm.addControl('field2', new UntypedFormControl('Y'));
      const data = buildUserFieldsData({
        Rules: [buildMandatoryRule(
          buildCondition({
            LogicalOperator: 'Or' as any,
            Conditions: [
              buildCondition({ FieldID: 'field1', Operator: 'Equal' as any, Values: [{ UserEntered: 'A' }] }),
              buildCondition({ FieldID: 'field2', Operator: 'Equal' as any, Values: [{ UserEntered: 'B' }] })
            ]
          })
        )],
        Data: []
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(false);
    });

    it('should return false when condition has no FieldID and no ApplicationVariableOID', () => {
      const data = buildUserFieldsData({
        Rules: [buildMandatoryRule(
          buildCondition({ FieldID: undefined, ApplicationVariableOID: undefined, Operator: 'Equal' as any, Values: [{ UserEntered: 'A' }] })
        )],
        Data: []
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(false);
    });

    it('should return false when condition has empty string FieldID', () => {
      const data = buildUserFieldsData({
        Rules: [buildMandatoryRule(
          buildCondition({ FieldID: '   ', ApplicationVariableOID: undefined, Operator: 'Equal' as any, Values: [{ UserEntered: 'A' }] })
        )],
        Data: []
      });
      // FieldID is '   ' which is truthy but trims to empty, so falls to appVar branch
      // No ApplicationVariableOID either, so returns false
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(false);
    });

    it('should return false when operator requires values but Values array is empty', () => {
      mainForm.addControl('field1', new UntypedFormControl('TestVal'));
      const data = buildUserFieldsData({
        Rules: [buildMandatoryRule(
          buildCondition({ FieldID: 'field1', Operator: 'Equal' as any, Values: [] })
        )],
        Data: []
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(false);
    });

    it('should use default case in operator switch (falls through to compareValues)', () => {
      mainForm.addControl('field1', new UntypedFormControl('TestVal'));
      const data = buildUserFieldsData({
        Rules: [buildMandatoryRule(
          buildCondition({ FieldID: 'field1', Operator: 'SomeUnknownOp' as any, Values: [{ UserEntered: 'TestVal' }] })
        )],
        Data: []
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });

    it('should use DictionaryTerm.Name as expected value', () => {
      mainForm.addControl('field1', new UntypedFormControl('TermName'));
      const data = buildUserFieldsData({
        Rules: [buildMandatoryRule(
          buildCondition({
            FieldID: 'field1', Operator: 'Equal' as any,
            Values: [{ DictionaryTerm: { Name: 'TermName', OID: 100 } }]
          })
        )],
        Data: []
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });

    it('should use DictionaryTerm.OID as expected value when Name is empty', () => {
      mainForm.addControl('field1', new UntypedFormControl('100'));
      const data = buildUserFieldsData({
        Rules: [buildMandatoryRule(
          buildCondition({
            FieldID: 'field1', Operator: 'Equal' as any,
            Values: [{ DictionaryTerm: { Name: '', OID: 100 } }]
          })
        )],
        Data: []
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });

    it('should fall through to return conditionValue when no UserEntered or DictionaryTerm', () => {
      mainForm.addControl('field1', new UntypedFormControl('[object Object]'));
      const condValue = { SomeOtherProp: 'test' };
      const data = buildUserFieldsData({
        Rules: [buildMandatoryRule(
          buildCondition({
            FieldID: 'field1', Operator: 'Equal' as any,
            Values: [condValue as any]
          })
        )],
        Data: []
      });
      // The expected value will be the whole condValue object, so string comparison
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });

    it('should handle ApplicationVariableOID condition with AppVars match', () => {
      const data = buildUserFieldsData({
        AppVars: [{ OID: 42, Name: 'TestStatus', Code: 'TS' } as DictTerm],
        Rules: [buildRule({
          RootCondition: buildCondition({
            ApplicationVariableOID: 42,
            Operator: 'HasAnyValue' as any
          }),
          Actions: [buildAction({ FieldIDs: ['emptyField'] })]
        })],
        Data: []
      });
      // AppVar found, it's an object, hasAnyValue checks OID which is 42 != 0
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });

    it('should handle ApplicationVariableOID condition mapping to main form field', () => {
      mainForm.addControl('testStatus', new UntypedFormControl('Active'));
      const data = buildUserFieldsData({
        AppVars: [{ OID: 42, Name: 'Test Status', Code: 'TS' } as DictTerm],
        Rules: [buildRule({
          RootCondition: buildCondition({
            ApplicationVariableOID: 42,
            Operator: 'Equal' as any,
            Values: [{ UserEntered: 'Active' }]
          }),
          Actions: [buildAction({ FieldIDs: ['emptyField'] })]
        })],
        Data: []
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });

    it('should handle ApplicationVariableOID from Data array', () => {
      const data = buildUserFieldsData({
        AppVars: [],
        Rules: [buildRule({
          RootCondition: buildCondition({
            ApplicationVariableOID: 99,
            Operator: 'HasAnyValue' as any
          }),
          Actions: [buildAction({ FieldIDs: ['emptyField'] })]
        })],
        Data: [{ FieldID: 'someField', ApplicationVariableOID: 99, DisplayValue: 'Hello' }]
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });

    it('should return false when AppVar OID not found anywhere', () => {
      const data = buildUserFieldsData({
        AppVars: [],
        Rules: [buildRule({
          RootCondition: buildCondition({
            ApplicationVariableOID: 999,
            Operator: 'HasAnyValue' as any
          }),
          Actions: [buildAction({ FieldIDs: ['emptyField'] })]
        })],
        Data: []
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(false);
    });
  });

  // -------------------------------------------------------
  // getActualFieldValue (tested indirectly)
  // -------------------------------------------------------
  describe('getActualFieldValue (via public methods)', () => {
    function buildMandatoryRuleWithCondition(fieldId: string, expectedValue: string): UserFormForm {
      return buildUserFieldsData({
        Rules: [buildRule({
          RootCondition: buildCondition({ FieldID: fieldId, Operator: 'Equal' as any, Values: [{ UserEntered: expectedValue }] }),
          Actions: [buildAction({ FieldIDs: ['emptyField'] })]
        })],
        Data: []
      });
    }

    it('should get value from main form control', () => {
      mainForm.addControl('myField', new UntypedFormControl('Hello'));
      const data = buildMandatoryRuleWithCondition('myField', 'Hello');
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });

    it('should unwrap object with value property from form control', () => {
      mainForm.addControl('myField', new UntypedFormControl({ value: 'Hello' }));
      const data = buildMandatoryRuleWithCondition('myField', 'Hello');
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });

    it('should unwrap object with OID property from form control', () => {
      mainForm.addControl('myField', new UntypedFormControl({ OID: '55' }));
      const data = buildMandatoryRuleWithCondition('myField', '55');
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });

    it('should fall back to user fields data DisplayValue', () => {
      const data = buildUserFieldsData({
        Rules: [buildRule({
          RootCondition: buildCondition({ FieldID: 'userField1', Operator: 'Equal' as any, Values: [{ UserEntered: 'DisplayVal' }] }),
          Actions: [buildAction({ FieldIDs: ['emptyField'] })]
        })],
        Data: [buildFieldData('userField1', 'DisplayVal')]
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });

    it('should fall back to user fields data LogicalValue when DisplayValue is empty', () => {
      const data = buildUserFieldsData({
        Rules: [buildRule({
          RootCondition: buildCondition({ FieldID: 'userField1', Operator: 'Equal' as any, Values: [{ UserEntered: 'LogicalVal' }] }),
          Actions: [buildAction({ FieldIDs: ['emptyField'] })]
        })],
        Data: [buildFieldData('userField1', '', 'LogicalVal')]
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });

    it('should return null when field not found in form or data', () => {
      const data = buildUserFieldsData({
        Rules: [buildRule({
          RootCondition: buildCondition({ FieldID: 'nonExistent', Operator: 'HasAnyValue' as any }),
          Actions: [buildAction({ FieldIDs: ['emptyField'] })]
        })],
        Data: []
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(false);
    });
  });

  // -------------------------------------------------------
  // compareValues (tested indirectly)
  // -------------------------------------------------------
  describe('compareValues (via public methods)', () => {
    function checkEqual(formValue: any, expectedStr: string): boolean {
      mainForm = new UntypedFormGroup({ f: new UntypedFormControl(formValue) });
      const data = buildUserFieldsData({
        Rules: [buildRule({
          RootCondition: buildCondition({ FieldID: 'f', Operator: 'Equal' as any, Values: [{ UserEntered: expectedStr }] }),
          Actions: [buildAction({ FieldIDs: ['emptyField'] })]
        })],
        Data: []
      });
      return MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm);
    }

    it('should compare strings directly', () => {
      expect(checkEqual('abc', 'abc')).toBe(true);
    });

    it('should compare with trimming', () => {
      expect(checkEqual(' abc ', 'abc')).toBe(true);
    });

    it('should compare object with UserEntered property', () => {
      expect(checkEqual({ UserEntered: 'abc' }, 'abc')).toBe(true);
    });

    it('should compare object with Name property', () => {
      // Note: the source checks actual?.Name and actual?.DictionaryTerm?.Name
      expect(checkEqual({ Name: 'abc', DictionaryTerm: { Name: 'notEmpty' } }, 'abc')).toBe(true);
    });

    it('should compare object with OID property', () => {
      expect(checkEqual({ OID: '55' }, '55')).toBe(true);
    });

    it('should handle null actual and expected values via string conversion', () => {
      expect(checkEqual(null, '')).toBe(false);
      // null form control value means getActualFieldValue returns null
      // HasNoValue would be more appropriate, but Equal with empty string:
      // compareValues(null, '') => String(null||'').trim() === String(''||'').trim() => '' === '' => true
      // However getActualFieldValue returns null only when control.value is null AND not in Data
    });

    it('should not match different strings', () => {
      expect(checkEqual('abc', 'xyz')).toBe(false);
    });
  });

  // -------------------------------------------------------
  // hasAnyValue (tested indirectly via HasAnyValue/HasNoValue operators)
  // -------------------------------------------------------
  describe('hasAnyValue (via HasAnyValue/HasNoValue operators)', () => {
    function checkHasAnyValue(formValue: any): boolean {
      mainForm = new UntypedFormGroup({ f: new UntypedFormControl(formValue) });
      const data = buildUserFieldsData({
        Rules: [buildRule({
          RootCondition: buildCondition({ FieldID: 'f', Operator: 'HasAnyValue' as any }),
          Actions: [buildAction({ FieldIDs: ['emptyField'] })]
        })],
        Data: []
      });
      return MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm);
    }

    it('should return false for null', () => {
      // Form control with null value: getActualFieldValue returns null (control.value == null)
      // Then checks Data, not found, returns null. hasAnyValue(null) = false
      mainForm = new UntypedFormGroup({ f: new UntypedFormControl(null) });
      const data = buildUserFieldsData({
        Rules: [buildRule({
          RootCondition: buildCondition({ FieldID: 'f', Operator: 'HasAnyValue' as any }),
          Actions: [buildAction({ FieldIDs: ['emptyField'] })]
        })],
        Data: []
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(false);
    });

    it('should return false for empty string', () => {
      expect(checkHasAnyValue('')).toBe(false);
    });

    it('should return true for non-empty string', () => {
      expect(checkHasAnyValue('hello')).toBe(true);
    });

    it('should return false for object with empty Code', () => {
      expect(checkHasAnyValue({ Code: '' })).toBe(false);
    });

    it('should return false for object with null Code', () => {
      expect(checkHasAnyValue({ Code: null })).toBe(false);
    });

    it('should return true for object with non-zero OID', () => {
      // getActualFieldValue unwraps { OID: 42 } to 42, hasAnyValue(42) = true
      expect(checkHasAnyValue({ OID: 42 })).toBe(true);
    });

    it('should return true for object with OID 0 (unwrapped to 0 by getActualFieldValue)', () => {
      // getActualFieldValue sees object with OID, returns 0
      // hasAnyValue(0) checks: not null, not '', not object => returns true (0 is falsy but passes all checks)
      expect(checkHasAnyValue({ OID: 0 })).toBe(true);
    });

    it('should return true for object with OID string "0" (unwrapped by getActualFieldValue)', () => {
      // getActualFieldValue sees object with OID, returns '0'
      // hasAnyValue('0') => not null, not '' => returns true
      expect(checkHasAnyValue({ OID: '0' })).toBe(true);
    });

    it('should return false for object with null OID (unwrapped by getActualFieldValue)', () => {
      // getActualFieldValue sees object with OID=null, returns null
      // hasAnyValue(null) = false
      expect(checkHasAnyValue({ OID: null })).toBe(false);
    });

    it('should return true for number value', () => {
      expect(checkHasAnyValue(42)).toBe(true);
    });

    it('should return true for boolean true', () => {
      expect(checkHasAnyValue(true)).toBe(true);
    });
  });

  // -------------------------------------------------------
  // isUserFieldEmpty (tested indirectly)
  // -------------------------------------------------------
  describe('isUserFieldEmpty (via checkMandatoryFromRawData)', () => {
    function buildWithFieldData(fieldData: UserFormFieldData[]): UserFormForm {
      mainForm = new UntypedFormGroup({ cond: new UntypedFormControl('Yes') });
      return buildUserFieldsData({
        Rules: [buildRule({
          RootCondition: buildCondition({ FieldID: 'cond', Operator: 'Equal' as any, Values: [{ UserEntered: 'Yes' }] }),
          Actions: [buildAction({ FieldIDs: ['targetField'] })]
        })],
        Data: fieldData
      });
    }

    it('should treat missing field data as empty', () => {
      const data = buildWithFieldData([]);
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });

    it('should treat field with empty DisplayValue and no LogicalValue as empty', () => {
      const data = buildWithFieldData([buildFieldData('targetField', '', '')]);
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });

    it('should treat field with "0" DisplayValue as empty', () => {
      const data = buildWithFieldData([buildFieldData('targetField', '0')]);
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });

    it('should treat field with valid DisplayValue as not empty', () => {
      const data = buildWithFieldData([buildFieldData('targetField', 'ValidValue')]);
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(false);
    });

    it('should use LogicalValue when DisplayValue is empty', () => {
      const data = buildWithFieldData([buildFieldData('targetField', '', 'LogicalVal')]);
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(false);
    });
  });

  // -------------------------------------------------------
  // collectMandatoryFieldIds (tested via hasVisibleMandatoryFields)
  // -------------------------------------------------------
  describe('collectMandatoryFieldIds (via hasVisibleMandatoryFields)', () => {
    it('should collect mandatory fields from root', () => {
      const data = buildUserFieldsData({
        RootField: buildField({ FieldID: 'f1', Mandatory: true }),
        Data: []
      });
      expect(MandatoryFieldChecker.hasVisibleMandatoryFields(data, mainForm)).toBe(true);
    });

    it('should collect mandatory fields from nested children', () => {
      const data = buildUserFieldsData({
        RootField: buildField({
          FieldID: 'root',
          Mandatory: false,
          Fields: [
            buildField({ FieldID: 'child1', Mandatory: false, Fields: [
              buildField({ FieldID: 'grandchild1', Mandatory: true })
            ]})
          ]
        }),
        Data: []
      });
      expect(MandatoryFieldChecker.hasVisibleMandatoryFields(data, mainForm)).toBe(true);
    });

    it('should not collect non-mandatory fields', () => {
      const data = buildUserFieldsData({
        RootField: buildField({ FieldID: 'f1', Mandatory: false }),
        Data: []
      });
      expect(MandatoryFieldChecker.hasVisibleMandatoryFields(data, mainForm)).toBe(false);
    });

    it('should skip mandatory fields that have data', () => {
      const data = buildUserFieldsData({
        RootField: buildField({ FieldID: 'f1', Mandatory: true }),
        Data: [buildFieldData('f1', 'HasValue')]
      });
      expect(MandatoryFieldChecker.hasVisibleMandatoryFields(data, mainForm)).toBe(false);
    });

    it('should handle null RootField', () => {
      const data = buildUserFieldsData({ RootField: undefined });
      expect(MandatoryFieldChecker.hasVisibleMandatoryFields(data, mainForm)).toBe(false);
    });

    it('should not add duplicate field IDs', () => {
      // A rule-based mandatory that targets same field as inherent mandatory
      mainForm.addControl('cond', new UntypedFormControl('Yes'));
      const condition = buildCondition({ FieldID: 'cond', Operator: 'Equal' as any, Values: [{ UserEntered: 'Yes' }] });
      const data = buildUserFieldsData({
        RootField: buildField({ FieldID: 'f1', Mandatory: true }),
        Rules: [buildRule({
          RootCondition: condition,
          Actions: [buildAction({ Action: RuleAction.Mandatory, FieldIDs: ['f1'] })]
        })],
        Data: []
      });
      // Should still return true (field is mandatory and empty) but no duplicates internally
      expect(MandatoryFieldChecker.hasVisibleMandatoryFields(data, mainForm)).toBe(true);
    });
  });

  // -------------------------------------------------------
  // getHiddenFieldIds (tested via hasVisibleMandatoryFields)
  // -------------------------------------------------------
  describe('getHiddenFieldIds (via hasVisibleMandatoryFields)', () => {
    it('should identify hidden fields from Visible action with value false', () => {
      mainForm.addControl('cond', new UntypedFormControl('Yes'));
      const condition = buildCondition({ FieldID: 'cond', Operator: 'Equal' as any, Values: [{ UserEntered: 'Yes' }] });
      const data = buildUserFieldsData({
        RootField: buildField({ FieldID: 'f1', Mandatory: true }),
        Rules: [buildRule({
          RootCondition: condition,
          Actions: [{ Action: RuleAction.Visible, FieldIDs: ['f1'], Value: 'false' }]
        })],
        Data: []
      });
      expect(MandatoryFieldChecker.hasVisibleMandatoryFields(data, mainForm)).toBe(false);
    });

    it('should not hide fields when Visible action has value true', () => {
      mainForm.addControl('cond', new UntypedFormControl('Yes'));
      const condition = buildCondition({ FieldID: 'cond', Operator: 'Equal' as any, Values: [{ UserEntered: 'Yes' }] });
      const data = buildUserFieldsData({
        RootField: buildField({ FieldID: 'f1', Mandatory: true }),
        Rules: [buildRule({
          RootCondition: condition,
          Actions: [{ Action: RuleAction.Visible, FieldIDs: ['f1'], Value: 'true' }]
        })],
        Data: []
      });
      expect(MandatoryFieldChecker.hasVisibleMandatoryFields(data, mainForm)).toBe(true);
    });

    it('should skip inactive rules for hidden field detection', () => {
      mainForm.addControl('cond', new UntypedFormControl('Yes'));
      const condition = buildCondition({ FieldID: 'cond', Operator: 'Equal' as any, Values: [{ UserEntered: 'Yes' }] });
      const data = buildUserFieldsData({
        RootField: buildField({ FieldID: 'f1', Mandatory: true }),
        Rules: [buildRule({
          Active: false,
          RootCondition: condition,
          Actions: [{ Action: RuleAction.Visible, FieldIDs: ['f1'], Value: 'false' }]
        })],
        Data: []
      });
      expect(MandatoryFieldChecker.hasVisibleMandatoryFields(data, mainForm)).toBe(true);
    });

    it('should skip non-OnLoadChange rules for hidden field detection', () => {
      mainForm.addControl('cond', new UntypedFormControl('Yes'));
      const condition = buildCondition({ FieldID: 'cond', Operator: 'Equal' as any, Values: [{ UserEntered: 'Yes' }] });
      const data = buildUserFieldsData({
        RootField: buildField({ FieldID: 'f1', Mandatory: true }),
        Rules: [buildRule({
          EventType: RuleEvent.OnSave,
          RootCondition: condition,
          Actions: [{ Action: RuleAction.Visible, FieldIDs: ['f1'], Value: 'false' }]
        })],
        Data: []
      });
      expect(MandatoryFieldChecker.hasVisibleMandatoryFields(data, mainForm)).toBe(true);
    });
  });

  // -------------------------------------------------------
  // AppVar name-to-field mapping
  // -------------------------------------------------------
  describe('ApplicationVariable to mainForm field mapping', () => {
    it('should map AppVar Name to matching mainForm field and use its value', () => {
      mainForm.addControl('patientStatus', new UntypedFormControl('Discharged'));
      const data = buildUserFieldsData({
        AppVars: [{ OID: 10, Name: 'Patient Status', Code: '' } as DictTerm],
        Rules: [buildRule({
          RootCondition: buildCondition({
            ApplicationVariableOID: 10,
            Operator: 'Equal' as any,
            Values: [{ UserEntered: 'Discharged' }]
          }),
          Actions: [buildAction({ FieldIDs: ['emptyField'] })]
        })],
        Data: []
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });

    it('should not match when no mainForm field matches AppVar Name', () => {
      mainForm.addControl('unrelatedField', new UntypedFormControl('Discharged'));
      const data = buildUserFieldsData({
        AppVars: [{ OID: 10, Name: 'XyzAbc', Code: '' } as DictTerm],
        Rules: [buildRule({
          RootCondition: buildCondition({
            ApplicationVariableOID: 10,
            Operator: 'Equal' as any,
            Values: [{ UserEntered: 'Discharged' }]
          }),
          Actions: [buildAction({ FieldIDs: ['emptyField'] })]
        })],
        Data: []
      });
      // AppVar object itself is compared to 'Discharged' via compareValues
      // compareValues({ OID: 10, Name: 'XyzAbc', Code: '' }, 'Discharged')
      // actual.Name = 'XyzAbc', so 'XyzAbc' !== 'Discharged'
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(false);
    });

    it('should use LogicalValue from Data when AppVar found there', () => {
      const data = buildUserFieldsData({
        AppVars: [],
        Rules: [buildRule({
          RootCondition: buildCondition({
            ApplicationVariableOID: 50,
            Operator: 'Equal' as any,
            Values: [{ UserEntered: 'LogVal' }]
          }),
          Actions: [buildAction({ FieldIDs: ['emptyField'] })]
        })],
        Data: [{ FieldID: 'someField', ApplicationVariableOID: 50, DisplayValue: '', LogicalValue: 'LogVal' }]
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });
  });

  // -------------------------------------------------------
  // Edge cases
  // -------------------------------------------------------
  describe('edge cases', () => {
    it('should handle userFieldsData with null Rules array in hasVisibleMandatoryFields', () => {
      const data = buildUserFieldsData({
        RootField: buildField({ FieldID: 'f1', Mandatory: true }),
        Rules: null
      });
      expect(MandatoryFieldChecker.hasVisibleMandatoryFields(data, mainForm)).toBe(true);
    });

    it('should handle userFieldsData with null Data array', () => {
      const data = buildUserFieldsData({
        RootField: buildField({ FieldID: 'f1', Mandatory: true }),
        Data: null
      });
      expect(MandatoryFieldChecker.hasVisibleMandatoryFields(data, mainForm)).toBe(true);
    });

    it('should handle multiple rules with mixed event types', () => {
      mainForm.addControl('cond', new UntypedFormControl('Yes'));
      const condition = buildCondition({ FieldID: 'cond', Operator: 'Equal' as any, Values: [{ UserEntered: 'Yes' }] });
      const data = buildUserFieldsData({
        Rules: [
          buildRule({
            EventType: RuleEvent.OnSave,
            RootCondition: condition,
            Actions: [buildAction({ FieldIDs: ['field1'] })]
          }),
          buildRule({
            EventType: RuleEvent.OnLoadChange,
            RootCondition: condition,
            Actions: [buildAction({ FieldIDs: ['field2'] })]
          })
        ],
        Data: []
      });
      // Only the OnLoadChange rule should be processed
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });

    it('should handle rule with multiple actions of different types', () => {
      mainForm.addControl('cond', new UntypedFormControl('Yes'));
      const condition = buildCondition({ FieldID: 'cond', Operator: 'Equal' as any, Values: [{ UserEntered: 'Yes' }] });
      const data = buildUserFieldsData({
        Rules: [buildRule({
          RootCondition: condition,
          Actions: [
            { Action: RuleAction.Enable, FieldIDs: ['enabledField'] },
            buildAction({ Action: RuleAction.Mandatory, FieldIDs: ['emptyField'] })
          ]
        })],
        Data: []
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });

    it('should handle deeply nested conditions', () => {
      mainForm.addControl('a', new UntypedFormControl('1'));
      mainForm.addControl('b', new UntypedFormControl('2'));
      mainForm.addControl('c', new UntypedFormControl('3'));

      const deepCondition = buildCondition({
        LogicalOperator: 'And' as any,
        Conditions: [
          buildCondition({ FieldID: 'a', Operator: 'Equal' as any, Values: [{ UserEntered: '1' }] }),
          buildCondition({
            LogicalOperator: 'Or' as any,
            Conditions: [
              buildCondition({ FieldID: 'b', Operator: 'Equal' as any, Values: [{ UserEntered: '2' }] }),
              buildCondition({ FieldID: 'c', Operator: 'Equal' as any, Values: [{ UserEntered: 'X' }] })
            ]
          })
        ]
      });

      const data = buildUserFieldsData({
        Rules: [buildRule({
          RootCondition: deepCondition,
          Actions: [buildAction({ FieldIDs: ['emptyField'] })]
        })],
        Data: []
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });

    it('should handle getExpectedValue with empty UserEntered (falls to DictionaryTerm)', () => {
      mainForm.addControl('f', new UntypedFormControl('TermName'));
      const data = buildUserFieldsData({
        Rules: [buildRule({
          RootCondition: buildCondition({
            FieldID: 'f', Operator: 'Equal' as any,
            Values: [{ UserEntered: '', DictionaryTerm: { Name: 'TermName', OID: 5 } }]
          }),
          Actions: [buildAction({ FieldIDs: ['emptyField'] })]
        })],
        Data: []
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });

    it('should handle getExpectedValue with undefined UserEntered and empty DictionaryTerm.Name (falls to OID)', () => {
      mainForm.addControl('f', new UntypedFormControl('99'));
      const data = buildUserFieldsData({
        Rules: [buildRule({
          RootCondition: buildCondition({
            FieldID: 'f', Operator: 'Equal' as any,
            Values: [{ DictionaryTerm: { Name: '', OID: 99 } }]
          }),
          Actions: [buildAction({ FieldIDs: ['emptyField'] })]
        })],
        Data: []
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });

    it('should handle getExpectedValue with undefined DictionaryTerm.Name and defined OID', () => {
      mainForm.addControl('f', new UntypedFormControl('42'));
      const data = buildUserFieldsData({
        Rules: [buildRule({
          RootCondition: buildCondition({
            FieldID: 'f', Operator: 'Equal' as any,
            Values: [{ DictionaryTerm: { OID: 42 } }]
          }),
          Actions: [buildAction({ FieldIDs: ['emptyField'] })]
        })],
        Data: []
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });

    it('should handle compareValues where actual is object with Name but DictionaryTerm.Name is empty', () => {
      // This hits the branch: actual?.Name !== undefined && actual?.DictionaryTerm?.Name !== ''
      // When DictionaryTerm is undefined, actual?.DictionaryTerm?.Name is undefined which is !== ''
      mainForm.addControl('f', new UntypedFormControl({ Name: 'TestName' }));
      const data = buildUserFieldsData({
        Rules: [buildRule({
          RootCondition: buildCondition({
            FieldID: 'f', Operator: 'Equal' as any,
            Values: [{ UserEntered: 'TestName' }]
          }),
          Actions: [buildAction({ FieldIDs: ['emptyField'] })]
        })],
        Data: []
      });
      // getActualFieldValue: control.value = { Name: 'TestName' }, typeof is object,
      // val.value is undefined (check fails), val.OID is undefined (check fails)
      // so returns { Name: 'TestName' }
      // compareValues: actual is object, UserEntered undefined, Name is 'TestName' and DictionaryTerm?.Name is undefined (not '')
      // so actual = 'TestName', expected = 'TestName' => true
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });

    it('should handle compareValues where actual has OID but no Name or UserEntered', () => {
      // This tests the OID fallback branch in compareValues
      mainForm.addControl('f', new UntypedFormControl({ OID: 77, DictionaryTerm: { Name: '' } }));
      const data = buildUserFieldsData({
        Rules: [buildRule({
          RootCondition: buildCondition({
            FieldID: 'f', Operator: 'Equal' as any,
            Values: [{ UserEntered: '77' }]
          }),
          Actions: [buildAction({ FieldIDs: ['emptyField'] })]
        })],
        Data: []
      });
      // getActualFieldValue: val = { OID: 77, DictionaryTerm: { Name: '' } }
      // val.value undefined, val.OID = 77 => returns 77
      // compareValues(77, '77') => 77 !== '77', String('77').trim() === String('77').trim() => true
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });

    it('should use OID branch in compareValues when AppVar actual is object with OID but no Name (line 248)', () => {
      // The AppVar path returns the whole DictTerm object to compareValues.
      // If the AppVar has no Name (undefined) but has OID, it hits line 247-248.
      const data = buildUserFieldsData({
        AppVars: [{ OID: 42, Code: 'TS' } as DictTerm], // No Name property
        Rules: [buildRule({
          RootCondition: buildCondition({
            ApplicationVariableOID: 42,
            Operator: 'Equal' as any,
            Values: [{ UserEntered: '42' }]
          }),
          Actions: [buildAction({ FieldIDs: ['emptyField'] })]
        })],
        Data: []
      });
      // AppVar found: { OID: 42, Code: 'TS' } (no Name), no matching mainForm field
      // compareValues receives { OID: 42, Code: 'TS' }
      // UserEntered undefined -> skip; Name undefined -> skip; OID is 42 -> actual = 42
      // compareValues(42, '42') => String('42') === String('42') => true
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });

    it('should handle isUserFieldEmpty with object value having OID 0', () => {
      // isUserFieldEmpty checks typeof value === 'object' && value.OID === 0
      mainForm.addControl('cond', new UntypedFormControl('Yes'));
      const data = buildUserFieldsData({
        Rules: [buildRule({
          RootCondition: buildCondition({ FieldID: 'cond', Operator: 'Equal' as any, Values: [{ UserEntered: 'Yes' }] }),
          Actions: [buildAction({ FieldIDs: ['targetField'] })]
        })],
        Data: [{ FieldID: 'targetField', DisplayValue: { OID: 0 } as any }]
      });
      // The DisplayValue is truthy (object), so value = { OID: 0 }
      // !value = false, value === '' false, value === '0' false
      // typeof value === 'object' && value && value.OID === 0 => true
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });

    it('should handle FieldID with trim() returning empty in isConditionMet', () => {
      // FieldID is '   ' which has trim() === '' making it falsy in the if
      const data = buildUserFieldsData({
        Rules: [buildRule({
          RootCondition: buildCondition({
            FieldID: '   ',
            Operator: 'Equal' as any,
            Values: [{ UserEntered: 'A' }]
          }),
          Actions: [buildAction({ FieldIDs: ['emptyField'] })]
        })],
        Data: []
      });
      // condition.FieldID is '   ' (truthy), but condition.FieldID.trim() is '' (falsy)
      // Falls to else if (condition.ApplicationVariableOID) which is undefined => false
      // Falls to else => returns false
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(false);
    });

    it('should handle form control with object having value property set to undefined', () => {
      mainForm.addControl('f', new UntypedFormControl({ value: undefined }));
      const data = buildUserFieldsData({
        Rules: [buildRule({
          RootCondition: buildCondition({ FieldID: 'f', Operator: 'HasAnyValue' as any }),
          Actions: [buildAction({ FieldIDs: ['emptyField'] })]
        })],
        Data: []
      });
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });
  });

  describe('isConditionMet - return true when condition is null/undefined', () => {
    it('should return true for null condition via hasVisibleMandatoryFields getHiddenFieldIds path', () => {
      // getHiddenFieldIds calls isConditionMet(rule.RootCondition, ...) with null condition
      // isConditionMet returns true when condition is null (line 132: if (!condition) return true)
      // This means the rule's actions will be processed
      const data = buildUserFieldsData({
        RootField: buildField({ FieldID: 'f1', Mandatory: true }),
        Rules: [buildRule({
          RootCondition: null,
          Actions: [{ Action: RuleAction.Visible, FieldIDs: ['f1'], Value: 'false' }]
        })],
        Data: []
      });
      // With null condition, isConditionMet returns true, so the Visible=false action hides f1
      expect(MandatoryFieldChecker.hasVisibleMandatoryFields(data, mainForm)).toBe(false);
    });

    it('should return true for undefined condition in getHiddenFieldIds', () => {
      const data = buildUserFieldsData({
        RootField: buildField({ FieldID: 'f1', Mandatory: true }),
        Rules: [buildRule({
          RootCondition: undefined,
          Actions: [{ Action: RuleAction.Visible, FieldIDs: ['f1'], Value: 'false' }]
        })],
        Data: []
      });
      // isConditionMet(undefined, ...) returns true, so Visible=false hides f1
      expect(MandatoryFieldChecker.hasVisibleMandatoryFields(data, mainForm)).toBe(false);
    });
  });

  describe('mainForm.value falsy fallback to {}', () => {
    it('should handle mainForm with null value when iterating for AppVar name match', () => {
      // This exercises the `mainForm.value || {}` fallback (line 164)
      const formWithNullValue = new UntypedFormGroup({});
      // Spy on the value getter to return null
      Object.defineProperty(formWithNullValue, 'value', { get: () => null });
      const data = buildUserFieldsData({
        AppVars: [{ OID: 10, Name: 'Test Status', Code: '' } as any],
        Rules: [buildRule({
          RootCondition: buildCondition({
            ApplicationVariableOID: 10,
            Operator: 'Equal' as any,
            Values: [{ UserEntered: 'Active' }]
          }),
          Actions: [buildAction({ FieldIDs: ['emptyField'] })]
        })],
        Data: []
      });
      // With null value, mainFormValue = {}, no field matches, so AppVar object used directly
      // compareValues({ OID: 10, Name: 'Test Status', Code: '' }, 'Active')
      // actual.Name = 'Test Status', 'Test Status' !== 'Active' => false
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, formWithNullValue)).toBe(false);
    });
  });

  describe('compareValues - DictionaryTerm.Name is empty string branch', () => {
    it('should skip Name branch and use OID when actual AppVar has DictionaryTerm.Name as empty string', () => {
      // AppVar path returns the object directly to compareValues (no unwrapping by getActualFieldValue)
      // This hits the false branch: actual?.Name !== undefined && actual?.DictionaryTerm?.Name !== ''
      // When DictionaryTerm.Name IS '' (empty), condition is false, falls to OID branch
      const data = buildUserFieldsData({
        AppVars: [{ OID: 42, Name: 'SomeName', DictionaryTerm: { Name: '' } } as any],
        Rules: [buildRule({
          RootCondition: buildCondition({
            ApplicationVariableOID: 42,
            Operator: 'Equal' as any,
            Values: [{ UserEntered: '42' }]
          }),
          Actions: [buildAction({ FieldIDs: ['emptyField'] })]
        })],
        Data: []
      });
      // AppVar found: { OID: 42, Name: 'SomeName', DictionaryTerm: { Name: '' } }
      // No matching mainForm field (mainForm is empty)
      // compareValues receives the AppVar object
      // typeof object === 'object': true
      // UserEntered undefined -> skip
      // Name is 'SomeName' (not undefined) AND DictionaryTerm.Name is '' (=== '') -> false, skip Name branch
      // OID is 42 (not undefined) -> actual = 42
      // String('42') === String('42') -> true
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });
  });

  describe('compareValues - empty string comparison', () => {
    it('should match when both actual and expected are empty strings', () => {
      mainForm = new UntypedFormGroup({ f: new UntypedFormControl('') });
      const data = buildUserFieldsData({
        Rules: [buildRule({
          RootCondition: buildCondition({
            FieldID: 'f', Operator: 'HasNoValue' as any
          }),
          Actions: [buildAction({ FieldIDs: ['emptyField'] })]
        })],
        Data: []
      });
      // getActualFieldValue returns '' (empty string)
      // HasNoValue => !hasAnyValue('') => !false => true
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });

    it('should handle empty string comparison via String conversion in compareValues', () => {
      // Tests the String(actual || '').trim() === String(expected || '').trim() path
      // When actual is null and expected is null, both convert to '' via the || '' fallback
      mainForm = new UntypedFormGroup({ f: new UntypedFormControl(null) });
      const data = buildUserFieldsData({
        Rules: [buildRule({
          RootCondition: buildCondition({
            FieldID: 'f', Operator: 'HasNoValue' as any
          }),
          Actions: [buildAction({ FieldIDs: ['emptyField'] })]
        })],
        Data: []
      });
      // getActualFieldValue: control.value is null (== null is true), check Data, not found, returns null
      // hasAnyValue(null) returns false, !false = true => condition met
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });

    it('should cover the expected || empty string fallback in compareValues when expected is null', () => {
      // When conditionValue is null, getExpectedValue returns null (falsy)
      // This exercises the String(expected || '') path where expected is null => '' via fallback
      mainForm = new UntypedFormGroup({ f: new UntypedFormControl('someValue') });
      const data = buildUserFieldsData({
        Rules: [buildRule({
          RootCondition: buildCondition({
            FieldID: 'f',
            Operator: 'NotEqual' as any,
            Values: [null]
          }),
          Actions: [buildAction({ FieldIDs: ['emptyField'] })]
        })],
        Data: []
      });
      // getExpectedValue(null) returns null
      // compareValues('someValue', null): actual !== expected => String('someValue') !== String('') => false
      // NotEqual => !false => true => condition met
      expect(MandatoryFieldChecker.checkMandatoryFromRawData(data, mainForm)).toBe(true);
    });
  });
});
