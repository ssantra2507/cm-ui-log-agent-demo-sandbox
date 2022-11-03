import { TestBed } from '@angular/core/testing';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { FormlyTemplateOptions } from '@ngx-formly/core';
import { BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { Utilities } from 'src/cm-core/classes/utilities';
import {
  BaseFieldTypes,
  RuleAction,
  RuleEvent,
  RuleLogicalOperator,
  RuleOperator,
  UserFormField,
  UserFormRule,
  UserFormRuleConditionValue,
} from 'projects/cm-midas-api';
import { RulesService } from './rules.service';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';

describe('RulesService', () => {
  let service: RulesService;
  let modalService: BsModalService;
  const formBuilder: FormBuilder = new FormBuilder();

  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [ModalModule.forRoot(),
         ReactiveFormsModule, HttpClientTestingModule,RouterTestingModule
        ],
      providers: [BsModalService, 
        { provide: FormBuilder, useValue: formBuilder },
        RulesService],
    })
  );

  beforeEach(() => {
    service = TestBed.inject(RulesService);
    service.utils = new Utilities();
    service.onPreventSaveWarnings = '';
    service.onActionWarnings = '';
    service.context = {
      theModel: {
        isVisible: new Map<string, boolean>(),
        isDisabled: new Map<string, boolean>(),
        isRequired: new Map<string, boolean>(),
        isReadOnly: new Map<string, boolean>(),
        isMandatory: new Map<string, boolean>(),
        isSecureComments: new Map<string, boolean>(),
        fieldType: new Map<string, BaseFieldTypes>(),
        categoricalFields: new Map<string, { value: string; label: string }>(),
        isInquiry: false,
        tabList: [],
      },
      ruleControlFields: new Map<string, number[]>(),
      theForm: formBuilder.group({
        F35: 'Hi',
        F37: 22,
        F38: null,
        F50: '12:00 PM',
        F51: '2:00 PM',
        F52: '1/1/2020',
        F53: '1/10/2020',
        F54: '1/1/2020#12:00 PM',
        F55: '1/10/2020#2:00 PM',
        F60: null,
      }),
      formRawData: {
        RootField: { Fields: [] },
        Rules: [
          { Active: true, EventType: 'OnLoadChange' },
          { Active: true, EventType: 'OnSave' },
        ],
        Data: [{ ApplicationVariableOID: 235, DisplayValue: 'Pending', LogicalValue: '8' }],
      },
      fields: [],
      userFields: new Map<string, UserFormField>(),
      canSave: true,
      appVarData: {
        235: { rules: [3], data: { DisplayValue: 'Pending', LogicalValue: 21 } },
        50: { rules: [2], data: { DisplayValue: '12:00 PM' } },
        51: { rules: [1], data: { DisplayValue: '2:00 PM' } },
        52: { rules: [0], data: { DisplayValue: '1/1/2020' } },
        53: { rules: [3], data: { DisplayValue: '1/10/2020' } },
        54: { rules: [5], data: { DisplayValue: '1/1/2020#12:00 PM' } },
        55: { rules: [2], data: { DisplayValue: '1/10/2020#2:00 PM' } },
      },
    };

    service.context.ruleControlFields['F35'] = [3];
  });

  it('should be created', () => {
    const service: RulesService = TestBed.inject(RulesService);
    expect(service).toBeTruthy();
  });

  describe(`setContext`, () => {
    it(`should set context`, () => {
      // Arrange
      const context = {
        ruleControlFields: new Map<string, number[]>(),
        theForm: new FormGroup({}),
        theModel: null,
        fields: [],
        userFields: new Map<string, UserFormField>(),
        canSave: false,
        appVarData: {},
      };

      // Act
      service.setContext(context);

      // Assert
      expect(service.context.canSave).toEqual(false);
    });
  });

  describe(`actionVisible`, () => {
    xit(`should determine whether the condition check is met and set visible`, () => {
      // Arrange
      const action = { Action: 'Visible', FieldIDs: ['someField'] };
      const visibilityTabCheckSpy = spyOn(service, 'visibilityTabCheck').and.callFake(() => null);

      // Act
      service.actionVisible(action, '', true,{},0);

      // Assert
      expect(service?.context?.theModel?.isVisible?.['someField']).toEqual(true);
      expect(visibilityTabCheckSpy).toHaveBeenCalled();
    });

    it(`should determine whether the condition check is met and set visible`, () => {
      // Arrange  
      const action = { Action: 'Visible', FieldIDs: [] };
      const visibilityTabCheckSpy = spyOn(service, 'visibilityTabCheck').and.callFake(() => null);

      // Act
      service.actionVisible(action, '', true,{},0);

      // Assert
      expect(!!service.context.theModel.isVisible['someField']).toEqual(false);
      expect(visibilityTabCheckSpy).not.toHaveBeenCalled();
    });
  });

  describe(`getConditionalFields`, () => {
    it(`grabs fields from rules that we need to watch for changes to run rules`, () => {
      // Arrange
      const rules: UserFormRule[] = [
        {
          Active: true,
          EventType: RuleEvent.OnLoadChange,
          Actions: [],
          RootCondition: {
            Conditions: [
              { FieldID: 'F37', ApplicationVariableOID: 295, Values: [] },
              { ApplicationVariableOID: 295, Values: [] },
            ],
          },
        },
      ];
      const getConditionalActionIDsSpy = spyOn(service, 'getConditionalActionIDs').and.callFake(() => null);
      const addConditionalFieldIdSpy = spyOn(service, 'addConditionalFieldId').and.callFake(() => null);
      const addAppVarIDSpy = spyOn(service, 'addAppVarID').and.callFake(() => null);

      // Act
      service.getConditionalFields(rules);

      // Assert
      expect(getConditionalActionIDsSpy).not.toHaveBeenCalled();
      expect(addConditionalFieldIdSpy).toHaveBeenCalled();
      expect(addAppVarIDSpy).toHaveBeenCalled();
    });
  });

  describe(`getConditionalActionIDs`, () => {
    it(`switches through action types and adds the appropriate field to conditional fields`, () => {
      // Arrange
      const action = {};
      const addConditionalFieldIdSpy = spyOn(service, 'addConditionalFieldId').and.callFake(() => null);
      const addAppVarIDSpy = spyOn(service, 'addAppVarID').and.callFake(() => null);

      // Act
      service.getConditionalActionIDs(action, 0);

      // Assert
      expect(addConditionalFieldIdSpy).not.toHaveBeenCalled();
      expect(addAppVarIDSpy).not.toHaveBeenCalled();
    });

    it(`switches through action types and adds the appropriate field to conditional fields`, () => {
      // Arrange
      const action = { Action: RuleAction.ComputeElapsedDate, EndFieldID: 'F25' };
      const addConditionalFieldIdSpy = spyOn(service, 'addConditionalFieldId').and.callFake(() => null);
      const addAppVarIDSpy = spyOn(service, 'addAppVarID').and.callFake(() => null);

      // Act
      service.getConditionalActionIDs(action, 0);

      // Assert
      expect(addConditionalFieldIdSpy).toHaveBeenCalled();
      expect(addAppVarIDSpy).not.toHaveBeenCalled();
    });

    it(`switches through action types and adds the appropriate field to conditional fields`, () => {
      // Arrange
      const action = { Action: RuleAction.ComputeElapsedCombo, StartFieldID: 'F25' };
      const addConditionalFieldIdSpy = spyOn(service, 'addConditionalFieldId').and.callFake(() => null);
      const addAppVarIDSpy = spyOn(service, 'addAppVarID').and.callFake(() => null);

      // Act
      service.getConditionalActionIDs(action, 0);

      // Assert
      expect(addConditionalFieldIdSpy).toHaveBeenCalled();
      expect(addAppVarIDSpy).not.toHaveBeenCalled();
    });

    it(`switches through action types and adds the appropriate field to conditional fields`, () => {
      // Arrange
      const action = { Action: RuleAction.ComputeElapsedTime, EndAppVarOID: 22, StartAppVarOID: 255 };
      const addConditionalFieldIdSpy = spyOn(service, 'addConditionalFieldId').and.callFake(() => null);
      const addAppVarIDSpy = spyOn(service, 'addAppVarID').and.callFake(() => null);

      // Act
      service.getConditionalActionIDs(action, 0);

      // Assert
      expect(addConditionalFieldIdSpy).not.toHaveBeenCalled();
      expect(addAppVarIDSpy).toHaveBeenCalled();
    });

    it(`switches through action types and adds the appropriate field to conditional fields`, () => {
      // Arrange
      const action = {
        Action: RuleAction.ComputeCategorical,
        CategoricalSourceFieldID: 'F22',
        CategoricalSourceAppVarOID: 255,
      };
      const addConditionalFieldIdSpy = spyOn(service, 'addConditionalFieldId').and.callFake(() => null);
      const addAppVarIDSpy = spyOn(service, 'addAppVarID').and.callFake(() => null);

      // Act
      service.getConditionalActionIDs(action, 0);

      // Assert
      expect(addConditionalFieldIdSpy).toHaveBeenCalled();
      expect(addAppVarIDSpy).toHaveBeenCalled();
    });

    it(`switches through action types and adds the appropriate field to conditional fields`, () => {
      // Arrange
      const action = { Action: RuleAction.ComputeComputed, ComputedFields: [{ FieldID: 'F22', AppVarOID: 255 }] };
      const addConditionalFieldIdSpy = spyOn(service, 'addConditionalFieldId').and.callFake(() => null);
      const addAppVarIDSpy = spyOn(service, 'addAppVarID').and.callFake(() => null);

      // Act
      service.getConditionalActionIDs(action, 0);

      // Assert
      expect(addConditionalFieldIdSpy).toHaveBeenCalled();
      expect(addAppVarIDSpy).toHaveBeenCalled();
    });
  });

  xdescribe(`addConditionalFieldId`, () => {
    it(`should add the conditional field to the ruleControlFields object`, () => {
      // Arrange
      service.context.ruleControlFields = new Map<string, number[]>();

      // Act
      service.addConditionalFieldId('F35', 3);

      // Assert
      expect(service?.context?.ruleControlFields['F35']).toEqual([3]);
    });
  });

  describe(`addAppVarID`, () => {
    it(`should add the conditional field to the appVarData object`, () => {
      // Arrange
      service.context.appVarData = {};

      // Act
      service.addAppVarID(235, 3);

      // Assert
      expect(service.context.appVarData['235'].rules).toEqual([3]);
    });
  });

  describe(`processRuleByAppVarID`, () => {
    it(`should trigger the process rules function`, () => {
      // Arrange
      service.context = {
        ruleControlFields: new Map<string, number[]>(),
        theForm: new FormGroup({}),
        formRawData: {
          RootField: { Fields: [] },
          Rules: [],
          Data: [],
        },
        fields: [],
        userFields: new Map<string, UserFormField>(),
        canSave: true,
        appVarData: { 235: { rules: ['rule'] } },
      };
      const processRuleSpy = spyOn(service, 'processRule').and.callFake(() => null);

      // Act
      service.processRuleByAppVarID(235);

      // Assert
      expect(processRuleSpy).toHaveBeenCalled();
    });
  });

  xdescribe(`processRuleByConditionalID`, () => {
    it(`should trigger the process rules function`, () => {
      // Arrange
      const processRuleSpy = spyOn(service, 'processRule').and.callFake(() => null);

      // Act
      service.processRuleByConditionalID('F35');

      // Assert
      expect(processRuleSpy).toHaveBeenCalled();
    });
  });

  describe(`processOnLoadRules`, () => {
    it(`should trigger the process rules function`, () => {
      // Arrange
      const processRuleSpy = spyOn(service, 'processRule').and.callFake(() => null);

      // Act
      service.processOnLoadRules();

      // Assert
      expect(processRuleSpy).toHaveBeenCalled();
    });
  });

  describe(`processOnSaveRules`, () => {
    it(`should trigger the process rules function`, async () => {
      // Arrange
      const processRuleSpy = await spyOn(service, 'processRule').and.callFake(() => {
        service.onPreventSaveWarnings = 'test message';
        return null;
      });
      const processOnSaveWarningsSpy = await spyOn(service, 'processPreventSaveWarnings');

      // Act
      service.processOnSaveRules();

      // Assert
      expect(processRuleSpy).toHaveBeenCalled();
    });

    it(`should trigger the process rules function`, () => {
      // Arrange
      service.context.formRawData.Rules = [{ Active: true, EventType: 'OnLoadChange' }];
      const processRuleSpy = spyOn(service, 'processRule').and.callFake(() => null);

      // Act
      service.processOnSaveRules();

      // Assert
      expect(processRuleSpy).not.toHaveBeenCalled();
    });

    it(`should not trigger the process rules function`, () => {
      // Arrange
      service.context.formRawData.Rules = null;
      const processRuleSpy = spyOn(service, 'processRule').and.callFake(() => null);

      // Act
      service.processOnSaveRules();

      // Assert
      expect(processRuleSpy).not.toHaveBeenCalled();
    });
  });

  describe(`processRule`, () => {
    xit(`should trigger the check conditions && process action functions`, () => {
      // Arrange
      const rule: UserFormRule = {
        Active: true,
        EventType: RuleEvent.OnLoadChange,
        Actions: [{ Action: RuleAction.Visible, FieldIDs: ['someField'] }],
        RootCondition: {
          Conditions: [
            {
              FieldID: 'F37',
              ApplicationVariableOID: 295,
              LogicalOperator: RuleLogicalOperator.None,
              Operator: RuleOperator.Equal,
              Values: [],
            },
          ],
        },
      };
      const processConditionsSpy = spyOn(service, 'processConditions').and.callFake(() => null);
      const processActionSpy = spyOn(service, 'processAction').and.callFake(() => null);

      // Act
      service.processRule(rule, true);

      // Assert
      expect(processConditionsSpy).toHaveBeenCalled();
      expect(processActionSpy).toHaveBeenCalled();
    });

    it(`should find no available rule and return`, () => {
      // Arrange
      const rule = null;
      const processConditionsSpy = spyOn(service, 'processConditions').and.callFake(() => null);
      const processActionSpy = spyOn(service, 'processAction').and.callFake(() => null);

      // Act
      service.processRule(rule, false);

      // Assert
      expect(processConditionsSpy).not.toHaveBeenCalled();
      expect(processActionSpy).not.toHaveBeenCalled();
    });
  });

  describe(`processConditions`, () => {
    it(`should process the conditions of a rule: 1`, () => {
      // Arrange
      const rootCondition = {
        Conditions: [
          {
            FieldID: 'F37',
            ApplicationVariableOID: 295,
            LogicalOperator: RuleLogicalOperator.None,
            Operator: RuleOperator.None,
            Values: [],
          },
        ],
      };
      const processConditionSpy = spyOn(service, 'processCondition').and.callFake(() => true);

      // Act
      service.processConditions(rootCondition);

      // Assert
      expect(processConditionSpy).toHaveBeenCalled();
    });

    it(`should process the conditions of a rule: 2`, () => {
      // Arrange
      const rootCondition = {};
      const processConditionSpy = spyOn(service, 'processCondition').and.callFake(() => true);

      // Act
      service.processConditions(rootCondition);

      // Assert
      expect(processConditionSpy).not.toHaveBeenCalled();
    });
  });

  describe(`processCondition`, () => {
    it(`should process the condition of a rule: 3`, () => {
      // Arrange
      const condition = { Operator: RuleOperator.Equal, FieldID: 'F37', LogicalOperator: RuleLogicalOperator.And };
      const comparisonConditionSpy = spyOn(service, 'comparisonCondition');

      // Act
      service.processCondition(condition,0);

      // Assert
      expect(comparisonConditionSpy).toHaveBeenCalled();
    });

    it(`should process the condition of a rule: 4`, () => {
      // Arrange
      const condition = { Operator: RuleOperator.InList, FieldID: 'F37', LogicalOperator: RuleLogicalOperator.And };
      const listCheckConditionSpy = spyOn(service, 'listCheckCondition');

      // Act
      service.processCondition(condition,0);

      // Assert
      expect(listCheckConditionSpy).toHaveBeenCalled();
    });

    it(`should process the condition of a rule: 5`, () => {
      // Arrange
      const condition = {
        Operator: RuleOperator.HasAnyValue,
        FieldID: 'F37',
        LogicalOperator: RuleLogicalOperator.And,
      };
      const valueCheckConditionSpy = spyOn(service, 'valueCheckCondition');

      // Act
      service.processCondition(condition,0);

      // Assert
      expect(valueCheckConditionSpy).toHaveBeenCalled();
    });

    it(`should process the condition of a rule: 6`, () => {
      // Arrange
      const condition = { Operator: RuleOperator.Group, FieldID: 'F37', LogicalOperator: RuleLogicalOperator.And };
      const processConditionsSpy = spyOn(service, 'processConditions');

      // Act
      service.processCondition(condition,0);

      // Assert
      expect(processConditionsSpy).toHaveBeenCalled();
    });

    it(`should process the condition of a rule: 7`, () => {
      // Arrange
      const condition = { FieldID: 'F37', LogicalOperator: RuleLogicalOperator.And };
      const processConditionsSpy = spyOn(service, 'processConditions');

      // Act
      service.processCondition(condition,0);

      // Assert
      expect(processConditionsSpy).not.toHaveBeenCalled();
    });
  });

  describe(`comparisonCondition`, () => {
    it(`should process the comparison condition: 8`, () => {
      // Arrange
      const condition = {
        Operator: RuleOperator.Equal,
        FieldID: 'F37',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ FieldID: 'hi' }],
      };
      const processValueSpy = spyOn(service, 'processValue');

      // Act
      service.comparisonCondition(condition,0);

      // Assert
      expect(processValueSpy).toHaveBeenCalled();
    });

    it(`should process the comparison condition: 9`, () => {
      // Arrange
      const condition = {
        Operator: RuleOperator.Equal,
        FieldID: 'F37',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ FieldID: 'hi' }],
      };
      const processValueSpy = spyOn(service, 'processValue').and.callFake(() => 'hi');

      // Act
      service.comparisonCondition(condition,0);

      // Assert
      expect(processValueSpy).toHaveBeenCalled();
    });

    it(`should process the comparison condition: 10`, () => {
      // Arrange
      const condition = {
        Operator: RuleOperator.NotEqual,
        ApplicationVariableOID: 235,
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ FieldID: 'hi' }],
      };
      const processValueSpy = spyOn(service, 'processValue').and.callFake(() => {
        return '8';
      });

      // Act
      service.comparisonCondition(condition,0);

      // Assert
      expect(processValueSpy).toHaveBeenCalled();
    });

    it(`should process the comparison condition: 11`, () => {
      // Arrange
      const condition = {
        Operator: RuleOperator.NotEqual,
        ApplicationVariableOID: 235,
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ FieldID: 'hi' }],
      };
      const processValueSpy = spyOn(service, 'processValue').and.callFake(() => {
        return '8';
      });

      // Act
      service.comparisonCondition(condition,0);

      // Assert
      expect(processValueSpy).toHaveBeenCalled();
    });

    it(`should process the comparison condition: 12`, () => {
      // Arrange
      const condition = {
        Operator: RuleOperator.GreaterThan,
        FieldID: 'F37',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ FieldID: '5' }],
      };
      const processValueSpy = spyOn(service, 'processValue').and.callFake(() => 5);

      // Act
      service.comparisonCondition(condition,0);

      // Assert
      expect(processValueSpy).toHaveBeenCalled();
    });

    it(`should process the comparison condition: 13`, () => {
      // Arrange
      const condition = {
        Operator: RuleOperator.GreaterThan,
        FieldID: 'F37',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ FieldID: 'hi' }],
      };
      const processValueSpy = spyOn(service, 'processValue').and.callFake(() => 'hi');

      // Act
      service.comparisonCondition(condition,0);

      // Assert
      expect(processValueSpy).toHaveBeenCalled();
    });

    it(`should process the comparison condition: 14`, () => {
      // Arrange
      const condition = {
        Operator: RuleOperator.GreaterThanOrEqual,
        FieldID: 'F37',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ FieldID: 'hi' }],
      };
      const processValueSpy = spyOn(service, 'processValue');

      // Act
      service.comparisonCondition(condition,0);

      // Assert
      expect(processValueSpy).toHaveBeenCalled();
    });

    it(`should process the comparison condition: 15`, () => {
      // Arrange
      const condition = {
        Operator: RuleOperator.GreaterThanOrEqual,
        FieldID: 'F37',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ FieldID: 'hi' }],
      };
      const processValueSpy = spyOn(service, 'processValue').and.callFake(() => 'hi');

      // Act
      service.comparisonCondition(condition,0);

      // Assert
      expect(processValueSpy).toHaveBeenCalled();
    });

    it(`should process the comparison condition: 16`, () => {
      // Arrange
      const condition = {
        Operator: RuleOperator.LessThan,
        FieldID: 'F37',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ FieldID: 'hi' }],
      };
      const processValueSpy = spyOn(service, 'processValue').and.callFake(() => 10);

      // Act
      service.comparisonCondition(condition,0);

      // Assert
      expect(processValueSpy).toHaveBeenCalled();
    });

    it(`should process the comparison condition: 17`, () => {
      // Arrange
      const condition = {
        Operator: RuleOperator.LessThan,
        FieldID: 'F37',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ FieldID: 'hi' }],
      };
      const processValueSpy = spyOn(service, 'processValue').and.callFake(() => 'hi');

      // Act
      service.comparisonCondition(condition,0);

      // Assert
      expect(processValueSpy).toHaveBeenCalled();
    });

    it(`should process the comparison condition: 18`, () => {
      // Arrange
      const condition = {
        Operator: RuleOperator.LessThanOrEqual,
        FieldID: 'F37',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ FieldID: 'hi' }],
      };
      const processValueSpy = spyOn(service, 'processValue');

      // Act
      service.comparisonCondition(condition,0);

      // Assert
      expect(processValueSpy).toHaveBeenCalled();
    });

    it(`should process the comparison condition: 19`, () => {
      // Arrange
      const condition = {
        Operator: RuleOperator.LessThanOrEqual,
        FieldID: 'F37',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ FieldID: 'hi' }],
      };
      const processValueSpy = spyOn(service, 'processValue').and.callFake(() => 'hi');

      // Act
      service.comparisonCondition(condition,0);

      // Assert
      expect(processValueSpy).toHaveBeenCalled();
    });
  });

  xdescribe(`listCheckCondition`, () => {
    it(`should check in list conditions: 1`, () => {
      // Arrange
      const condition = {
        Operator: RuleOperator.InList,
        FieldID: 'F37',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ DictionaryTerm: { OID: 22 } }],
      };

      // Act
      const isMet = service.listCheckCondition(condition,0);

      // Assert
      expect(isMet).toEqual(true);
    });

    it(`should check in list conditions: 2`, () => {
      // Arrange
      const condition = {
        Operator: RuleOperator.InList,
        FieldID: 'F37',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ DictionaryTerm: { OID: 21 } }],
      };

      // Act
      const isMet = service.listCheckCondition(condition,0);

      // Assert
      expect(isMet).toEqual(false);
    });
    it(`should check in list conditions: 3`, () => {
      // Arrange
      const condition = {
        Operator: RuleOperator.NotInList,
        ApplicationVariableOID: 235,
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ DictionaryTerm: { OID: 21 } }],
      };

      // Act
      const isMet = service.listCheckCondition(condition,0);

      // Assert
      expect(isMet).toEqual(false);
    });

    it(`should check in list conditions: 4`, () => {
      // Arrange

      const condition = {
        Operator: RuleOperator.NotInList,
        ApplicationVariableOID: 235,
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ DictionaryTerm: { OID: 22 } }],
      };

      // Act
      const isMet = service.listCheckCondition(condition,0);

      // Assert
      expect(isMet).toEqual(true);
    });
  });

  describe(`valueCheckCondition`, () => {
    it(`should check value conditions: 1`, () => {
      // Arrange
      const condition = {
        Operator: RuleOperator.HasAnyValue,
        FieldID: 'F37',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ DictionaryTerm: { OID: 22 } }],
      };

      // Act
      const isMet = service.valueCheckCondition(condition,0);

      // Assert
      expect(isMet).toEqual(true);
    });

    it(`should check value conditions: 2`, () => {
      // Arrange
      const condition = {
        Operator: RuleOperator.HasAnyValue,
        FieldID: 'F38',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ DictionaryTerm: { OID: 22 } }],
      };

      // Act
      const isMet = service.valueCheckCondition(condition,0);

      // Assert
      expect(isMet).toEqual(false);
    });

    it(`should check value conditions: 3`, () => {
      // Arrange

      const condition = {
        Operator: RuleOperator.HasNoValue,
        ApplicationVariableOID: 235,
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ DictionaryTerm: { OID: 22 } }],
      };

      // Act
      const isMet = service.valueCheckCondition(condition,0);

      // Assert
      expect(isMet).toEqual(false);
    });

    it(`should check value conditions: 4`, () => {
      // Arrange

      const condition = {
        Operator: RuleOperator.HasNoValue,
        ApplicationVariableOID: 236,
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ DictionaryTerm: { OID: 22 } }],
      };

      // Act
      const isMet = service.valueCheckCondition(condition,0);

      // Assert
      expect(isMet).toEqual(true);
    });
  });

  describe(`processValue`, () => {
    it(`should check value type and return specific value 1`, () => {
      // Arrange
      const value = { UserEntered: 'True', ApplicationVariableType: BaseFieldTypes.TextSingle };

      // Act
      const val = service.processValue(value);

      // Assert
      expect(val).toEqual(true);
    });

    it(`should check value type and return specific value 2`, () => {
      // Arrange
      const value = { UserEntered: 'False', ApplicationVariableType: BaseFieldTypes.TextSingle };

      // Act
      const val = service.processValue(value);

      // Assert
      expect(val).toEqual(false);
    });

    it(`should check value type and return specific value 3`, () => {
      // Arrange
      const value: UserFormRuleConditionValue = {
        UserEntered: 'Hi There',
        ApplicationVariableType: BaseFieldTypes.TextSingle,
      };

      // Act
      const val = service.processValue(value);

      // Assert
      expect(val).toEqual('Hi There');
    });

    it(`should check value type and return specific value 4`, () => {
      // Arrange
      const value = { DictionaryTerm: { OID: 22 }, ApplicationVariableType: BaseFieldTypes.TextSingle };

      // Act
      const val = service.processValue(value);

      // Assert
      expect(val).toEqual(22);
    });

    it(`should check value type and return specific value 5`, () => {
      // Arrange
      const value = { FieldID: 'F37' };

      // Act
      const val = service.processValue(value);

      // Assert
      expect(val).toEqual(22);
    });
  });

  describe(`getHelpTextClass`, () => {
    it(`null Test`, () => {
      // Act
      const helpText = service.getHelpTextClass(null);

      // Assert
      expect(helpText).toEqual('');
    });
    it(`undefined Test`, () => {
      // Act
      const helpText = service.getHelpTextClass(undefined);

      // Assert
      expect(helpText).toEqual('');
    });
    it(`formlyTemplateOptions with no HelpText Test`, () => {
      // Arrange
      const formlyTemplateOptions: FormlyTemplateOptions = {};
      // Act
      const helpText = service.getHelpTextClass(formlyTemplateOptions);

      // Assert
      expect(helpText).toEqual('');
    });
    it(`formlyTemplateOptions with helpText Test`, () => {
      // Arrange
      const formlyTemplateOptions: FormlyTemplateOptions = { helpText: 'helpText' };
      // Act
      const helpText = service.getHelpTextClass(formlyTemplateOptions);

      // Assert
      expect(helpText).toEqual('label-tool-tip');
    });
  });
});
