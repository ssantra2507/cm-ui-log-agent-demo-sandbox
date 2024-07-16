import { TestBed } from '@angular/core/testing';
import { UntypedFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { RuleOnLoadBehavior, RuleOperator } from 'projects/cm-midas-api';
import { FieldRulesService } from './field-rules.service';

describe('FieldRulesService', () => {
  // it('should create an instance', () => {
  //   expect(new RulesService()).toBeTruthy();
  // });

  let service: FieldRulesService;
  let modalService: BsModalService;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();

  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [ModalModule.forRoot(), ReactiveFormsModule],
      providers: [BsModalService, { provide: UntypedFormBuilder, useValue: formBuilder }],
    })
  );

  beforeEach(() => {
    service = TestBed.inject(FieldRulesService);
    modalService = TestBed.inject(BsModalService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
  describe('buildRulesDisplay Tests', () => {
    it('Nullull Test', () => {
      service.buildRulesDisplay(null);
      expect(service.fieldNames.size).toEqual(0);
    });
    it('Nullull Test', () => {
      service.buildRulesDisplay(undefined);
      expect(service.fieldNames.size).toEqual(0);
    });
    it('RawData empty Test', () => {
      let rawData = {
        RootField: { Fields: [] },
        AppVars: [],
        Rules: [],
      };
      service.buildRulesDisplay(rawData);
      expect(service.fieldNames.size).toEqual(0);
    });
    it('RawData empty Test', () => {
      let rawData = {
        RootField: { Fields: [] },
        AppVars: [],
        Rules: [],
      };
      let buildFieldNamesSpy = spyOn(service, 'buildFieldNames');
      service.buildRulesDisplay(rawData);
      expect(buildFieldNamesSpy).toHaveBeenCalledTimes(0);
    });
    it('RawData - RootField Null Test', () => {
      let rawData = { RootField: null, AppVars: [], Rules: [] };
      let buildFieldNamesSpy = spyOn(service, 'buildFieldNames');
      service.buildRulesDisplay(rawData);
      expect(buildFieldNamesSpy).toHaveBeenCalledTimes(0);
    });
    it('RawData - RootField undefined Test', () => {
      let rawData = { RootField: undefined, AppVars: [], Rules: [] };
      let buildFieldNamesSpy = spyOn(service, 'buildFieldNames');
      service.buildRulesDisplay(rawData);
      expect(buildFieldNamesSpy).toHaveBeenCalledTimes(0);
    });
    it('RawData - RootField - Fields Null Test', () => {
      let rawData = { RootField: { Fields: null }, AppVars: [], Rules: [] };
      let buildFieldNamesSpy = spyOn(service, 'buildFieldNames');
      service.buildRulesDisplay(rawData);
      expect(buildFieldNamesSpy).toHaveBeenCalledTimes(0);
    });
    it('RawData - RootField - Fields undefined Test', () => {
      let rawData = { RootField: { Fields: undefined }, AppVars: [], Rules: [] };
      let buildFieldNamesSpy = spyOn(service, 'buildFieldNames');
      service.buildRulesDisplay(rawData);
      expect(buildFieldNamesSpy).toHaveBeenCalledTimes(0);
    });
    it('RawData - RootField - Fields [] Test', () => {
      let rawData = { RootField: { Fields: [] }, AppVars: [], Rules: [] };
      let buildFieldNamesSpy = spyOn(service, 'buildFieldNames');
      service.buildRulesDisplay(rawData);
      expect(buildFieldNamesSpy).toHaveBeenCalledTimes(0);
    });
    it('RawData - RootField - Fields - Rules Null Test', () => {
      let rawData = {
        RootField: {
          Fields: [
            {
              FieldID: '1',
            },
          ],
        },
        Rules: null,
      };
      let buildFieldNamesSpy = spyOn(service, 'buildFieldNames');
      service.buildRulesDisplay(rawData);
      expect(buildFieldNamesSpy).toHaveBeenCalledTimes(0);
    });
    it('RawData - RootField - Fields - Rules undefined Test', () => {
      let rawData = {
        RootField: {
          Fields: [
            {
              FieldID: '1',
            },
          ],
        },
        Rules: undefined,
      };
      let buildFieldNamesSpy = spyOn(service, 'buildFieldNames');
      service.buildRulesDisplay(rawData);
      expect(buildFieldNamesSpy).toHaveBeenCalledTimes(0);
    });
    it('RawData - RootField - Fields - Rules [] Test', () => {
      let rawData = {
        RootField: {
          Fields: [
            {
              FieldID: '1',
            },
          ],
        },
        Rules: [],
      };
      let buildFieldNamesSpy = spyOn(service, 'buildFieldNames');
      service.buildRulesDisplay(rawData);
      expect(buildFieldNamesSpy).toHaveBeenCalledTimes(0);
    });
    it('RawData - RootField - Fields - with Rules Test', () => {
      let rawData = {
        RootField: {
          Fields: [
            {
              FieldID: '1',
            },
          ],
        },
        Rules: [
          {
            Name: 'test',
          },
        ],
      };
      let buildFieldNamesSpy = spyOn(service, 'buildFieldNames').and.callFake(() => {});
      let buildRuleSpy = spyOn(service, 'buildRule').and.returnValue([]);
      service.buildRulesDisplay(rawData);
      expect(buildFieldNamesSpy).toHaveBeenCalled();
      expect(buildRuleSpy).toHaveBeenCalledTimes(0);
    });
    it('RawData - RootField - Fields - with Rules AppVars Null Test', () => {
      let rawData = {
        RootField: {
          Fields: [
            {
              FieldID: '1',
            },
          ],
        },
        Rules: [
          {
            Name: 'test',
          },
        ],
        AppVars: null,
      };
      let buildFieldNamesSpy = spyOn(service, 'buildFieldNames').and.callFake(() => {});
      let buildRuleSpy = spyOn(service, 'buildRule').and.returnValue([]);
      service.buildRulesDisplay(rawData);
      expect(buildFieldNamesSpy).toHaveBeenCalled();
      expect(buildRuleSpy).toHaveBeenCalledTimes(0);
    });
    it('RawData - RootField - Fields - with Rules AppVars undefined Test', () => {
      let rawData = {
        RootField: {
          Fields: [
            {
              FieldID: '1',
            },
          ],
        },
        Rules: [
          {
            Name: 'test',
          },
        ],
        AppVars: undefined,
      };
      let buildFieldNamesSpy = spyOn(service, 'buildFieldNames').and.callFake(() => {});
      let buildRuleSpy = spyOn(service, 'buildRule').and.returnValue([]);
      service.buildRulesDisplay(rawData);
      expect(buildFieldNamesSpy).toHaveBeenCalled();
      expect(buildRuleSpy).toHaveBeenCalledTimes(0);
    });
    it('RawData - RootField - Fields - with Rules AppVars [] Test', () => {
      let rawData = {
        RootField: {
          Fields: [
            {
              FieldID: '1',
            },
          ],
        },
        Rules: [
          {
            Name: 'test',
          },
        ],
        AppVars: [],
      };
      let buildFieldNamesSpy = spyOn(service, 'buildFieldNames').and.callFake(() => {});
      let buildRuleSpy = spyOn(service, 'buildRule').and.returnValue([]);
      service.buildRulesDisplay(rawData);
      expect(buildFieldNamesSpy).toHaveBeenCalled();
      expect(buildRuleSpy).toHaveBeenCalledTimes(0);
    });
    it('RawData - RootField - Fields - with Rules with AppVars Test', () => {
      let rawData = {
        RootField: {
          Fields: [
            {
              FieldID: '1',
            },
          ],
        },
        Rules: [
          {
            Name: 'test',
          },
        ],
        AppVars: [
          {
            Name: 'Name',
            OID: 1,
          },
        ],
      };
      let buildFieldNamesSpy = spyOn(service, 'buildFieldNames').and.callFake(() => {});
      let buildRuleSpy = spyOn(service, 'buildRule').and.returnValue([]);
      service.buildRulesDisplay(rawData);
      expect(buildFieldNamesSpy).toHaveBeenCalled();
      expect(buildRuleSpy).toHaveBeenCalledTimes(0);
    });
    it('RawData - RootField - Fields - with Rules with AppVars Test', () => {
      let rawData = {
        RootField: {
          Fields: [
            {
              FieldID: '1',
            },
          ],
        },
        Rules: [
          {
            Name: 'test',
          },
        ],
        AppVars: [
          {
            Name: 'Name',
            OID: 2829,
          },
        ],
      };
      let buildFieldNamesSpy = spyOn(service, 'buildFieldNames').and.callFake(() => {});
      let buildRuleSpy = spyOn(service, 'buildRule').and.returnValue([]);
      service.buildRulesDisplay(rawData);
      expect(buildFieldNamesSpy).toHaveBeenCalled();
      expect(buildRuleSpy).toHaveBeenCalledTimes(0);
    });
    it('RawData - RootField - Fields - with Rules with FieldID with AppVars Test', () => {
      let rawData: any = {
        RootField: {
          Fields: [
            {
              FieldID: '1',
            },
          ],
        },
        Rules: [{ FieldIDsAffected: '1' }],
        AppVars: [
          {
            Name: 'Name',
            OID: '2829',
          },
        ],
      };
      let buildFieldNamesSpy = spyOn(service, 'buildFieldNames').and.callFake(() => {});
      let buildRuleSpy = spyOn(service, 'buildRule').and.returnValue([]);
      service.buildRulesDisplay(rawData);
      expect(buildFieldNamesSpy).toHaveBeenCalled();
      expect(buildRuleSpy).toHaveBeenCalled();
      expect(rawData.RootField.Fields[0].rulesDisplayData.length).toEqual(1);
      expect(rawData.RootField.Fields[0].rulesDisplayData[0].index).toEqual(1);
      expect(rawData.RootField.Fields[0].rulesDisplayData[0].displayData).toEqual([]);
    });
  });
  describe('buildFieldNames Tests', () => {
    it('Null test', () => {
      let buildFieldNamesSpy = spyOn(service, 'buildFieldNames');
      service.buildFieldNames(null);
      expect(buildFieldNamesSpy).toHaveBeenCalledTimes(1);
    });
    it('undefined test', () => {
      let buildFieldNamesSpy = spyOn(service, 'buildFieldNames');
      service.buildFieldNames(undefined);
      expect(buildFieldNamesSpy).toHaveBeenCalledTimes(1);
    });
    it('empty test', () => {
      let field = {};
      let buildFieldNamesSpy = spyOn(service, 'buildFieldNames');
      service.buildFieldNames(field);
      expect(buildFieldNamesSpy).toHaveBeenCalledTimes(1);
    });
    it('field with Fields null test', () => {
      let field = { Fields: null };
      let buildFieldNamesSpy = spyOn(service, 'buildFieldNames');
      service.buildFieldNames(field);
      expect(buildFieldNamesSpy).toHaveBeenCalledTimes(1);
    });
    it('field with Fields undefined test', () => {
      let field = { Fields: undefined };
      let buildFieldNamesSpy = spyOn(service, 'buildFieldNames');
      service.buildFieldNames(field);
      expect(buildFieldNamesSpy).toHaveBeenCalledTimes(1);
    });
    it('field with Fields empty test', () => {
      let field = { Fields: [] };
      let buildFieldNamesSpy = spyOn(service, 'buildFieldNames').and.callThrough();
      service.buildFieldNames(field);
      expect(buildFieldNamesSpy).toHaveBeenCalledTimes(1);
    });
    it('field with Fields test', () => {
      let field = { Fields: [{ FieldID: '1', RuleDisplayName: '1' }] };
      let buildFieldNamesSpy = spyOn(service, 'buildFieldNames').and.callThrough();
      service.buildFieldNames(field);
      expect(buildFieldNamesSpy).toHaveBeenCalledTimes(2);
    });
    it('field with nested Fields test', () => {
      let field = {
        Fields: [{ FieldID: '1', RuleDisplayName: '1', Fields: [{ FieldID: '1', RuleDisplayName: '1' }] }],
      };
      let buildFieldNamesSpy = spyOn(service, 'buildFieldNames').and.callThrough();
      service.buildFieldNames(field);
      expect(buildFieldNamesSpy).toHaveBeenCalledTimes(3);
    });
  });
  xdescribe('getFieldNames Tests', () => {
    it('null test', () => {
      const fieldName = service.getFieldNames(null, null, null);
      expect(fieldName).toEqual('<span style="font-weight: bold;">??? Field name not found</span>');
    });
    it('undefined test', () => {
      const fieldName = service.getFieldNames(undefined, undefined, undefined);
      expect(fieldName).toEqual('<span style="font-weight: bold;">??? Field name not found</span>');
    });
    it('null with 0 rule index test', () => {
      const fieldName = service.getFieldNames(undefined, 0, undefined);
      expect(fieldName).toEqual('<span style="font-weight: bold;">??? Field name not found</span>');
    });
    it('null with 1 rule index test', () => {
      const fieldName = service.getFieldNames(undefined, 1, undefined);
      expect(fieldName).toEqual('<span style="font-weight: bold;">??? Field name not found</span>');
    });
    it('null with 1 rule index with default isAction test', () => {
      const fieldName = service.getFieldNames(undefined, 1);
      expect(fieldName).toEqual('<span style="font-weight: bold;">??? Field name not found</span>');
    });
    it('null with 1 rule index with isAction true test', () => {
      const fieldName = service.getFieldNames(undefined, 1, true);
      expect(fieldName).toEqual('<span style="font-weight: bold;">??? Field name not found</span>');
    });
    it('empty with 1 rule index with default isAction test', () => {
      const fieldName = service.getFieldNames('', 1, true);
      expect(fieldName).toEqual('<span style="font-weight: bold;">??? Field name not found</span>');
    });
    it('empty with 1 rule index with default isAction test', () => {
      service.fieldInRulesAction.set('1', ',1,');
      service.fieldNames.set('1', 'name');
      const fieldName = service.getFieldNames('1', 1, true);
      expect(fieldName).toEqual('<span style="font-weight: bold;">name</span>');
    });
    it('empty with 1 rule index with default isAction test', () => {
      service.fieldInRulesCondition.set('1', ',1,');
      service.fieldNames.set('1', 'name:');
      const fieldName = service.getFieldNames('1', 1, false);
      expect(fieldName).toEqual('<span style="font-weight: bold;">name</span>');
    });
    it('empty with 1 rule index with default isAction test', () => {
      service.fieldNames.set('1', 'name');
      const fieldName = service.getFieldNames('1', 1, false);
      expect(fieldName).toEqual('<span style="font-weight: bold;">name</span>');
    });
  });
  xdescribe('getAppVarName Tests', () => {
    it('null test', () => {
      const output = `<span style="font-weight: bold;">???</span>`;
      let fieldInMultRulesCheckSpy = spyOn(service, 'fieldInMultRulesCheck').and.callFake(() => {});
      const result = service.getAppVarName(null, null, null, null);
      expect(result).toEqual(output);
      expect(fieldInMultRulesCheckSpy).toHaveBeenCalledTimes(0);
    });
    it('undefined test', () => {
      const output = `<span style="font-weight: bold;">???</span>`;
      let fieldInMultRulesCheckSpy = spyOn(service, 'fieldInMultRulesCheck').and.callFake(() => {});
      const result = service.getAppVarName(undefined, undefined, undefined, undefined);
      expect(result).toEqual(output);
      expect(fieldInMultRulesCheckSpy).toHaveBeenCalledTimes(0);
    });
    it('appVarNames test', () => {
      const output = `<span style="font-weight: bold;">1</span>`;
      service.appVarNames.set('1', '1');
      let fieldInMultRulesCheckSpy = spyOn(service, 'fieldInMultRulesCheck').and.callFake(() => {});
      const result = service.getAppVarName(1, undefined, undefined, undefined);
      expect(result).toEqual(output);
      expect(fieldInMultRulesCheckSpy).toHaveBeenCalledTimes(0);
    });
    it('fieldInMultRulesCheckSpy test', () => {
      const output = `<span style="font-weight: bold;">1</span>`;
      service.appVarNames.set('1', '1');
      let fieldInMultRulesCheckSpy = spyOn(service, 'fieldInMultRulesCheck').and.callFake(() => {});
      const result = service.getAppVarName(1, {}, '1', 1);
      expect(result).toEqual(output);
      expect(fieldInMultRulesCheckSpy).toHaveBeenCalledTimes(1);
    });
  });
  xdescribe('fieldInMultRulesCheck Tests', () => {
    it('null test', () => {
      let fieldInRulesActionSpy = spyOn(service.fieldInRulesAction, 'has').and.callThrough();
      let fieldInRulesSpy = spyOn(service.fieldInRules, 'has').and.callThrough();
      service.fieldInMultRulesCheck(null, null, null);
      expect(fieldInRulesActionSpy).toHaveBeenCalledTimes(0);
      expect(fieldInRulesSpy).toHaveBeenCalledTimes(0);
    });
    it('undefined test', () => {
      let fieldInRulesActionSpy = spyOn(service.fieldInRulesAction, 'has').and.callThrough();
      let fieldInRulesSpy = spyOn(service.fieldInRules, 'has').and.callThrough();
      service.fieldInMultRulesCheck(undefined, undefined, null);
      expect(fieldInRulesActionSpy).toHaveBeenCalledTimes(0);
      expect(fieldInRulesSpy).toHaveBeenCalledTimes(0);
    });
    it('null except fieldId test', () => {
      let fieldInRulesActionSpy = spyOn(service.fieldInRulesAction, 'has').and.callThrough();
      let fieldInRulesSpy = spyOn(service.fieldInRules, 'has').and.callThrough();
      service.fieldInMultRulesCheck('1', null, null);
      expect(fieldInRulesActionSpy).toHaveBeenCalledTimes(0);
      expect(fieldInRulesSpy).toHaveBeenCalledTimes(0);
    });
    it('null except ruleIndex test', () => {
      let fieldInRulesActionSpy = spyOn(service.fieldInRulesAction, 'has').and.callThrough();
      let fieldInRulesSpy = spyOn(service.fieldInRules, 'has').and.callThrough();
      service.fieldInMultRulesCheck(null, 1, null);
      expect(fieldInRulesActionSpy).toHaveBeenCalledTimes(0);
      expect(fieldInRulesSpy).toHaveBeenCalledTimes(0);
    });
    it('null except isAction default test', () => {
      let fieldInRulesActionSpy = spyOn(service.fieldInRulesAction, 'has').and.callThrough();
      let fieldInRulesSpy = spyOn(service.fieldInRules, 'has').and.callThrough();
      service.fieldInMultRulesCheck(null, null);
      expect(fieldInRulesActionSpy).toHaveBeenCalledTimes(0);
      expect(fieldInRulesSpy).toHaveBeenCalledTimes(0);
    });
    it('null except isAction true test', () => {
      let fieldInRulesActionSpy = spyOn(service.fieldInRulesAction, 'has').and.callThrough();
      let fieldInRulesSpy = spyOn(service.fieldInRules, 'has').and.callThrough();
      service.fieldInMultRulesCheck(null, null, true);
      expect(fieldInRulesActionSpy).toHaveBeenCalledTimes(0);
      expect(fieldInRulesSpy).toHaveBeenCalledTimes(0);
    });
    it('isAction default with set test', () => {
      let fieldInRulesActionSpy = spyOn(service.fieldInRulesAction, 'has').and.callThrough();
      let fieldInRulesSpy = spyOn(service.fieldInRules, 'has').and.callThrough();
      let fieldInRulesSpy1 = spyOn(service.fieldInRules, 'set');
      service.fieldInMultRulesCheck('1', 1);
      expect(fieldInRulesActionSpy).toHaveBeenCalledTimes(0);
      expect(fieldInRulesSpy).toHaveBeenCalledTimes(1);
      expect(fieldInRulesSpy1).toHaveBeenCalledTimes(1);
    });
    it('isAction default with has but not found test', () => {
      service.fieldInRules.set('1', '');
      let fieldInRulesActionSpy = spyOn(service.fieldInRulesAction, 'has').and.callThrough();
      let fieldInRulesSpy = spyOn(service.fieldInRules, 'has').and.callThrough();
      let fieldInRulesSpy1 = spyOn(service.fieldInRules, 'set');
      service.fieldInMultRulesCheck('1', 1);
      expect(fieldInRulesActionSpy).toHaveBeenCalledTimes(0);
      expect(fieldInRulesSpy).toHaveBeenCalledTimes(1);
      expect(fieldInRulesSpy1).toHaveBeenCalledTimes(0);
    });
    it('isAction default with has which contains test', () => {
      service.fieldInRules.set('1', ',1,');
      let fieldInRulesActionSpy = spyOn(service.fieldInRulesAction, 'has').and.callThrough();
      let fieldInRulesSpy = spyOn(service.fieldInRules, 'has').and.callThrough();
      let fieldInRulesSpy1 = spyOn(service.fieldInRules, 'set').and.callThrough();
      service.fieldInMultRulesCheck('1', 1);
      expect(fieldInRulesActionSpy).toHaveBeenCalledTimes(0);
      expect(fieldInRulesSpy).toHaveBeenCalledTimes(1);
      expect(fieldInRulesSpy1).toHaveBeenCalledTimes(0);
    });
    it('isAction true with set test', () => {
      let fieldInRulesActionSpy = spyOn(service.fieldInRulesAction, 'has').and.callThrough();
      let fieldInRulesActionSpy1 = spyOn(service.fieldInRulesAction, 'set').and.callThrough();
      service.fieldInMultRulesCheck('1', 1, true);
      expect(fieldInRulesActionSpy).toHaveBeenCalledTimes(1);
      expect(fieldInRulesActionSpy1).toHaveBeenCalledTimes(1);
    });
    it('isAction true with has but not found test', () => {
      service.fieldInRulesAction.set('1', '');
      let fieldInRulesActionSpy = spyOn(service.fieldInRulesAction, 'has').and.callThrough();
      let fieldInRulesActionSpy1 = spyOn(service.fieldInRulesAction, 'set').and.callThrough();
      service.fieldInMultRulesCheck('1', 1, true);
      expect(fieldInRulesActionSpy).toHaveBeenCalledTimes(1);
      expect(fieldInRulesActionSpy1).toHaveBeenCalledTimes(0);
    });
    it('isAction true with has which contains test', () => {
      service.fieldInRulesAction.set('1', ',1,');
      let fieldInRulesActionSpy = spyOn(service.fieldInRulesAction, 'has').and.callThrough();
      let fieldInRulesActionSpy1 = spyOn(service.fieldInRulesAction, 'set').and.callThrough();
      service.fieldInMultRulesCheck('1', 1, true);
      expect(fieldInRulesActionSpy).toHaveBeenCalledTimes(1);
      expect(fieldInRulesActionSpy1).toHaveBeenCalledTimes(0);
    });
  });
  describe('buildRule Tests', () => {
    it('null test', () => {
      const result = service.buildRule(null, null, null);
      expect(result.length).toEqual(0);
    });
    it('undefined test', () => {
      const result = service.buildRule(undefined, undefined, undefined);
      expect(result.length).toEqual(0);
    });
    it('default rule test', () => {
      let buildRuleActionSpy = spyOn(service, 'buildRuleAction').and.returnValue([]);
      let buildRuleIfConditionSpy = spyOn(service, 'buildRuleIfCondition').and.returnValue([]);

      const result = service.buildRule({}, '2', 3);
      expect(result.length).toEqual(2);
      expect(buildRuleActionSpy).toHaveBeenCalled();
      expect(buildRuleIfConditionSpy).toHaveBeenCalled();
    });
    it('rule with OnLoadBehavior null test', () => {
      let buildRuleActionSpy = spyOn(service, 'buildRuleAction').and.returnValue([]);
      let buildRuleIfConditionSpy = spyOn(service, 'buildRuleIfCondition').and.returnValue([]);
      const ruleParam = { OnLoadBehavior: null };
      const result = service.buildRule(ruleParam, '2', 3);
      expect(result.length).toEqual(2);
      expect(buildRuleActionSpy).toHaveBeenCalled();
      expect(buildRuleIfConditionSpy).toHaveBeenCalled();
    });
    it('rule with OnLoadBehavior undefined test', () => {
      let buildRuleActionSpy = spyOn(service, 'buildRuleAction').and.returnValue([]);
      let buildRuleIfConditionSpy = spyOn(service, 'buildRuleIfCondition').and.returnValue([]);
      const ruleParam = { OnLoadBehavior: undefined };
      const result = service.buildRule(ruleParam, '2', 3);
      expect(result.length).toEqual(2);
      expect(buildRuleActionSpy).toHaveBeenCalled();
      expect(buildRuleIfConditionSpy).toHaveBeenCalled();
    });
    it('rule with OnLoadBehavior test', () => {
      let buildRuleActionSpy = spyOn(service, 'buildRuleAction').and.returnValue([]);
      let buildRuleIfConditionSpy = spyOn(service, 'buildRuleIfCondition').and.returnValue([]);
      const ruleParam = { OnLoadBehavior: RuleOnLoadBehavior.DoNotRun };
      const result = service.buildRule(ruleParam, '2', 3);
      expect(result.length).toEqual(3);
      expect(buildRuleActionSpy).toHaveBeenCalled();
      expect(buildRuleIfConditionSpy).toHaveBeenCalled();
    });
  });
  describe('buildRule Tests', () => {
    it('null test', () => {
      const result = service.buildRule(null, null, null);
      expect(result.length).toEqual(0);
    });
    it('undefined test', () => {
      const result = service.buildRule(undefined, undefined, undefined);
      expect(result.length).toEqual(0);
    });
  });
  describe('buildRuleAction Tests', () => {
    it('null test', () => {
      const result = service.buildRuleAction(null, null, null);
      expect(result.length).toEqual(0);
    });
    it('undefined test', () => {
      const result = service.buildRuleAction(undefined, undefined, undefined);
      expect(result.length).toEqual(0);
    });
  });
  describe('buildFromRuleAction Tests', () => {
    it('null test', () => {
      const result = service.buildFromRuleAction(null, null, null, null);
      expect(result.length).toEqual(0);
    });
    it('undefined test', () => {
      const result = service.buildFromRuleAction(undefined, undefined, undefined, undefined);
      expect(result.length).toEqual(0);
    });
  });
  xdescribe('ruleActionComputeElapsed Tests', () => {
    it('null test', () => {
      const result = service.ruleActionComputeElapsed(null, null, null, null);
      expect(result.length).toEqual(0);
    });
    it('undefined test', () => {
      const result = service.ruleActionComputeElapsed(undefined, undefined, undefined, undefined);
      expect(result.length).toEqual(0);
    });
  });
  describe('ruleActionComputeCategorical Tests', () => {
    it('null test', () => {
      const result = service.ruleActionComputeCategorical(null, null, null, null);
      expect(result.length).toEqual(0);
    });
    it('undefined test', () => {
      const result = service.ruleActionComputeCategorical(undefined, undefined, undefined, undefined);
      expect(result.length).toEqual(0);
    });
  });
  describe('ruleActionComputeComputed Tests', () => {
    it('null test', () => {
      const result = service.ruleActionComputeComputed(null, null, null, null);
      expect(result.length).toEqual(0);
    });
    it('undefined test', () => {
      const result = service.ruleActionComputeComputed(undefined, undefined, undefined, undefined);
      expect(result.length).toEqual(0);
    });
  });
  describe('ruleEventType Tests', () => {
    it('null test', () => {
      const result = service.ruleEventType(null);
      expect(result.length).toEqual(0);
    });
    it('undefined test', () => {
      const result = service.ruleEventType(undefined);
      expect(result.length).toEqual(0);
    });
  });
  describe('buildRuleIfCondition Tests', () => {
    it('null test', () => {
      const result = service.buildRuleIfCondition(null, null, null);
      expect(result.length).toEqual(0);
    });
    it('undefined test', () => {
      const result = service.buildRuleIfCondition(undefined, undefined, undefined);
      expect(result.length).toEqual(0);
    });
  });
  describe('buildRuleCondition Tests', () => {
    it('null test', () => {
      const result = service.buildRuleCondition(null, null, null, null, null, null);
      expect(result.length).toEqual(1);
    });
    it('undefined test', () => {
      const result = service.buildRuleCondition(undefined, undefined, undefined, undefined, undefined, undefined);
      expect(result.length).toEqual(1);
    });
    it('ruleCondition empty test', () => {
      let ruleCondition = {};
      const result = service.buildRuleCondition(ruleCondition, undefined, undefined, undefined, undefined, undefined);
      expect(result.length).toEqual(0);
    });
    it('ruleCondition empty and level 0 test', () => {
      let ruleCondition = {};
      let level = 0;
      const result = service.buildRuleCondition(ruleCondition, undefined, undefined, undefined, undefined, level);
      expect(result.length).toEqual(0);
    });
    it('ruleCondition empty and level 2 test', () => {
      let ruleCondition = {};
      let level = 2;
      const result = service.buildRuleCondition(ruleCondition, undefined, undefined, undefined, undefined, level);
      expect(result.length).toEqual(0);
    });
    it('ruleCondition empty and level 1 test', () => {
      let ruleCondition = {};
      let level = 1;
      const result = service.buildRuleCondition(ruleCondition, undefined, undefined, undefined, undefined, level);
      expect(result.length).toEqual(1);
    });
    it('ruleCondition empty and level 1 with Operator null test', () => {
      let ruleCondition = { Operator: null };
      let level = 1;
      const result = service.buildRuleCondition(ruleCondition, undefined, undefined, undefined, undefined, level);
      expect(result.length).toEqual(1);
    });
    it('ruleCondition empty and level 1 with Operator undefined test', () => {
      let ruleCondition = { Operator: undefined };
      let level = 1;
      const result = service.buildRuleCondition(ruleCondition, undefined, undefined, undefined, undefined, level);
      expect(result.length).toEqual(1);
    });
    it('ruleCondition empty and level 1 with Group Operator test', () => {
      let ruleCondition = { Operator: RuleOperator.Group };
      let level = 1;
      const result = service.buildRuleCondition(ruleCondition, undefined, undefined, undefined, undefined, level);
      expect(result.length).toEqual(1);
    });
    it('ruleCondition empty and level 1 with empty Operator test', () => {
      let ruleCondition = { Operator: RuleOperator.None };
      let level = 1;
      const result = service.buildRuleCondition(ruleCondition, undefined, undefined, undefined, undefined, level);
      expect(result.length).toEqual(2);
    });
    it('ruleCondition and level 1 with Equal Operator test', () => {
      let ruleCondition = { Operator: RuleOperator.Equal };
      let level = 1;
      const result = service.buildRuleCondition(ruleCondition, undefined, undefined, undefined, undefined, level);
      expect(result.length).toEqual(2);
    });
    it('ruleCondition and level 1 with GreaterThan Operator test', () => {
      let ruleCondition = { Operator: RuleOperator.GreaterThan };
      let level = 1;
      const result = service.buildRuleCondition(ruleCondition, undefined, undefined, undefined, undefined, level);
      expect(result.length).toEqual(2);
    });
    it('ruleCondition and level 1 with GreaterThanOrEqual Operator test', () => {
      let ruleCondition = { Operator: RuleOperator.GreaterThanOrEqual };
      let level = 1;
      const result = service.buildRuleCondition(ruleCondition, undefined, undefined, undefined, undefined, level);
      expect(result.length).toEqual(2);
    });
    it('ruleCondition and level 1 with empty HasAnyValue Operator test', () => {
      let ruleCondition = { Operator: RuleOperator.HasAnyValue };
      let level = 1;
      const result = service.buildRuleCondition(ruleCondition, undefined, undefined, undefined, undefined, level);
      expect(result.length).toEqual(2);
    });
    it('ruleCondition and level 1 with HasNoValue Operator test', () => {
      let ruleCondition = { Operator: RuleOperator.HasNoValue };
      let level = 1;
      const result = service.buildRuleCondition(ruleCondition, undefined, undefined, undefined, undefined, level);
      expect(result.length).toEqual(2);
    });
    it('ruleCondition and level 1 with LessThan Operator test', () => {
      let ruleCondition = { Operator: RuleOperator.LessThan };
      let level = 1;
      const result = service.buildRuleCondition(ruleCondition, undefined, undefined, undefined, undefined, level);
      expect(result.length).toEqual(2);
    });
    it('ruleCondition and level 1 with LessThanOrEqual Operator test', () => {
      let ruleCondition = { Operator: RuleOperator.LessThanOrEqual };
      let level = 1;
      const result = service.buildRuleCondition(ruleCondition, undefined, undefined, undefined, undefined, level);
      expect(result.length).toEqual(2);
    });
    it('ruleCondition and level 1 with NotEqual Operator test', () => {
      let ruleCondition = { Operator: RuleOperator.NotEqual };
      let level = 1;
      const result = service.buildRuleCondition(ruleCondition, undefined, undefined, undefined, undefined, level);
      expect(result.length).toEqual(2);
    });
    it('ruleCondition and level 1 with InList Operator test', () => {
      let ruleCondition = { Operator: RuleOperator.InList };
      let level = 1;
      const result = service.buildRuleCondition(ruleCondition, undefined, undefined, undefined, undefined, level);
      expect(result.length).toEqual(2);
    });
    it('ruleCondition and level 1 with NotInList Operator test', () => {
      let ruleCondition = { Operator: RuleOperator.NotInList };
      let level = 1;
      const result = service.buildRuleCondition(ruleCondition, undefined, undefined, undefined, undefined, level);
      expect(result.length).toEqual(2);
    });
  });
  xdescribe('setShowRules Tests', () => {
    it('null test', (done) => {
      let first = true;
      service.showRules$.subscribe((value) => {
        if (first) {
          first = false;
          expect(value).toEqual(false);
        } else {
          expect(value).toBeNull();
        }
        done();
      });
      service.setShowRules(null);
    });
    it('undefined test', (done) => {
      let first = true;
      service.showRules$.subscribe((value) => {
        if (first) {
          first = false;
          expect(value).toEqual(false);
        } else {
          expect(value).toBeUndefined();
        }
        done();
      });
      service.setShowRules(undefined);
    });
    it('true test', (done) => {
      let first = true;
      service.showRules$.subscribe((value) => {
        if (first) {
          first = false;
          expect(value).toEqual(false);
        } else {
          expect(value).toEqual(true);
        }
        done();
      });
      service.setShowRules(true);
    });
    it('false test', (done) => {
      let first = true;
      service.showRules$.subscribe((value) => {
        if (first) {
          first = false;
          expect(value).toEqual(false);
        } else {
          expect(value).toEqual(false);
        }
        done();
      });
      service.setShowRules(false);
    });
  });
  describe('checkFieldHasRules Tests', () => {
    it('null test', () => {
      const result = service.checkFieldHasRules(null);
      expect(result).toEqual(false);
    });
    it('undefined test', () => {
      const result = service.checkFieldHasRules(undefined);
      expect(result).toEqual(false);
    });
    it('empty test', () => {
      const fieldData = {};
      const result = service.checkFieldHasRules(fieldData);
      expect(result).toEqual(false);
    });
    it('null rulesDisplayData test', () => {
      const fieldData = { rulesDisplayData: null };
      const result = service.checkFieldHasRules(fieldData);
      expect(result).toEqual(false);
    });
    it('zero rulesDisplayData test', () => {
      const fieldData = { rulesDisplayData: [] };
      const result = service.checkFieldHasRules(fieldData);
      expect(result).toEqual(false);
    });
    it('zero rulesDisplayData test', () => {
      const fieldData = { rulesDisplayData: [1] };
      const result = service.checkFieldHasRules(fieldData);
      expect(result).toEqual(true);
    });
  });
  describe('showHideFieldRulesIcon Tests', () => {
    it('null test', () => {
      let setHasRulesSpy = spyOn(service, 'setHasRules').and.callThrough();
      let checkFieldHasRulesSpy = spyOn(service, 'checkFieldHasRules').and.returnValue(false);
      const result = service.showHideFieldRulesIcon(null);
      expect(setHasRulesSpy).toHaveBeenCalledTimes(0);
      expect(checkFieldHasRulesSpy).toHaveBeenCalledTimes(1);
    });
    it('undefined test', () => {
      let setHasRulesSpy = spyOn(service, 'setHasRules').and.callThrough();
      let checkFieldHasRulesSpy = spyOn(service, 'checkFieldHasRules').and.returnValue(false);
      const result = service.showHideFieldRulesIcon(undefined);
      expect(setHasRulesSpy).toHaveBeenCalledTimes(0);
      expect(checkFieldHasRulesSpy).toHaveBeenCalledTimes(1);
    });
    it('undefined test', () => {
      let setHasRulesSpy = spyOn(service, 'setHasRules').and.callThrough();
      let checkFieldHasRulesSpy = spyOn(service, 'checkFieldHasRules').and.returnValue(true);
      const result = service.showHideFieldRulesIcon(undefined);
      expect(setHasRulesSpy).toHaveBeenCalledTimes(1);
      expect(checkFieldHasRulesSpy).toHaveBeenCalledTimes(1);
    });
  });
});
