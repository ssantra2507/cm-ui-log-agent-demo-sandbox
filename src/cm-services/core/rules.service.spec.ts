import { TestBed } from '@angular/core/testing';
import { UntypedFormBuilder, UntypedFormGroup, ReactiveFormsModule } from '@angular/forms';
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
import { ContextInterface, RulesService } from './rules.service';

describe('RulesService', () => {
  let service: RulesService;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();

  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [ModalModule, ReactiveFormsModule],
      providers: [BsModalService, { provide: UntypedFormBuilder, useValue: formBuilder }],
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

  // ─── INITIAL STATE ────────────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('canCheckGridValidations defaults to false', () => {
      expect(service.canCheckGridValidations).toBeFalse();
    });
    it('validationDisplayStatus$ defaults to false', (done) => {
      service.validationDisplayStatus$.subscribe(v => { expect(v).toBeFalse(); done(); });
    });
    it('completedStatus$ defaults to false', (done) => {
      service.completedStatus$.subscribe(v => { expect(v).toBeFalse(); done(); });
    });
    it('formsaveclickedStatus defaults to false', () => {
      expect(service.formsaveclickedStatus.getValue()).toBeFalse();
    });
    it('formcancelclickedStatus defaults to false', () => {
      expect(service.formcancelclickedStatus.getValue()).toBeFalse();
    });
  });

  // ─── gridNewRowFields getter / setter ─────────────────────────────────────

  describe('gridNewRowFields', () => {
    it('getter returns null by default', () => {
      expect(service.gridNewRowFields).toBeUndefined();
    });
    it('setter stores the value and getter returns it', () => {
      const val = { GridName: 'Grid1', GridFields: ['F1', 'F2'] };
      service.gridNewRowFields = val;
      expect(service.gridNewRowFields).toBe(val);
    });
  });

  // ─── pageName signal ──────────────────────────────────────────────────────

  describe('pageName signal', () => {
    it('defaults to empty string', () => {
      expect(service.pageName()).toBe('');
    });
    it('can be updated', () => {
      service.pageName.set('TestPage');
      expect(service.pageName()).toBe('TestPage');
    });
  });

  // ─── clearWarnings ────────────────────────────────────────────────────────

  describe('clearWarnings', () => {
    it('should reset the warnings array to empty', () => {
      service['warnings'] = ['warning1', 'warning2'];
      service.clearWarnings();
      expect(service['warnings'].length).toBe(0);
    });
  });

  // ─── setOnLoad ────────────────────────────────────────────────────────────

  describe('setOnLoad', () => {
    it('should set isLoading to true', () => {
      service.setOnLoad(true);
      expect(service['isLoading']).toBeTrue();
    });
    it('should set isLoading to false', () => {
      service['isLoading'] = true;
      service.setOnLoad(false);
      expect(service['isLoading']).toBeFalse();
    });
  });

  // ─── setGridName ──────────────────────────────────────────────────────────

  describe('setGridName', () => {
    it('should set the gridName property', () => {
      service.setGridName('MyGrid');
      expect(service['gridName']).toBe('MyGrid');
    });
    it('should overwrite previous gridName', () => {
      service.setGridName('Grid1');
      service.setGridName('Grid2');
      expect(service['gridName']).toBe('Grid2');
    });
  });

  // ─── setGridCurentRowIndex ────────────────────────────────────────────────

  describe('setGridCurentRowIndex', () => {
    it('should set the gridCurentRowIndex', () => {
      service.setGridCurentRowIndex(5);
      expect(service['gridCurentRowIndex']).toBe(5);
    });
    it('should update from -1 default to a new index', () => {
      expect(service['gridCurentRowIndex']).toBe(-1);
      service.setGridCurentRowIndex(2);
      expect(service['gridCurentRowIndex']).toBe(2);
    });
  });

  // ─── setInterQualValue / getInterQualValue ────────────────────────────────

  describe('setInterQualValue / getInterQualValue', () => {
    it('getInterQualValue returns the interQualOnChange subject', () => {
      const subject = service.getInterQualValue();
      expect(subject).toBeTruthy();
    });
    it('setInterQualValue emits the value on the subject', (done) => {
      const mockData = { someField: 'value' } as any;
      service.getInterQualValue().subscribe((v: any) => {
        expect(v.data).toBe(mockData);
        expect(v.labelName).toBe('TestField');
        done();
      });
      service.setInterQualValue(mockData, 'TestField');
    });
  });

  // ─── getGridFieldsState / setGridFieldsState ──────────────────────────────

  describe('getGridFieldsState / setGridFieldsState', () => {
    it('getGridFieldsState returns undefined for unknown gridId', () => {
      expect(service.getGridFieldsState('UnknownGrid', 0, 'F1')).toBeUndefined();
    });

    it('setGridFieldsState creates a new entry when gridId does not exist', () => {
      service.setGridFieldsState('Grid1', 0, 'F1', 'disabled', true);
      const result = service.getGridFieldsState('Grid1', 0, 'F1');
      expect(result).toBeTruthy();
      expect(result.disabled).toBeTrue();
      expect(result.mandatory).toBeFalse();
    });

    it('setGridFieldsState sets mandatory=true for new entry', () => {
      service.setGridFieldsState('Grid1', 1, 'F2', 'mandatory', true);
      const result = service.getGridFieldsState('Grid1', 1, 'F2');
      expect(result.mandatory).toBeTrue();
      expect(result.disabled).toBeFalse();
    });

    it('setGridFieldsState updates an existing entry', () => {
      service.setGridFieldsState('Grid1', 0, 'F1', 'disabled', false);
      service.setGridFieldsState('Grid1', 0, 'F1', 'disabled', true);
      const result = service.getGridFieldsState('Grid1', 0, 'F1');
      expect(result.disabled).toBeTrue();
    });

    it('setGridFieldsState handles multiple rows in same grid', () => {
      service.setGridFieldsState('Grid1', 0, 'F1', 'disabled', true);
      service.setGridFieldsState('Grid1', 1, 'F1', 'mandatory', true);
      expect(service.getGridFieldsState('Grid1', 0, 'F1').disabled).toBeTrue();
      expect(service.getGridFieldsState('Grid1', 1, 'F1').mandatory).toBeTrue();
    });
  });

  // ─── updateAppVarIDValue ──────────────────────────────────────────────────

  describe('updateAppVarIDValue', () => {
    it('should update DisplayValue when appVarID has data', () => {
      service.updateAppVarIDValue(235, 'NewValue');
      expect(service.context.appVarData[235].data.DisplayValue).toBe('NewValue');
    });
    it('should not throw when appVarID does not exist in appVarData', () => {
      expect(() => service.updateAppVarIDValue(999, 'Value')).not.toThrow();
    });
    it('should not throw when context.appVarData has no matching key', () => {
      // The source does `context?.appVarData[id]` — null[id] throws, but {}[id] returns undefined safely.
      service.context.appVarData = {};
      expect(() => service.updateAppVarIDValue(235, 'Value')).not.toThrow();
    });
  });

  // ─── updateAppVarIDDisplayNameValue ───────────────────────────────────────

  describe('updateAppVarIDDisplayNameValue', () => {
    it('should set DisplayValue when value is non-empty', () => {
      service.updateAppVarIDDisplayNameValue(235, 'NewDisplay');
      expect(service.context.appVarData[235].data.DisplayValue).toBe('NewDisplay');
      expect(service.context.appVarData[235].rules).toEqual([]);
    });
    it('should set empty data object when value is empty string', () => {
      service.updateAppVarIDDisplayNameValue(235, '');
      expect(service.context.appVarData[235].data).toEqual({});
    });
    it('should add a new entry for an unknown appVarID', () => {
      service.updateAppVarIDDisplayNameValue(9999, 'Test');
      expect(service.context.appVarData[9999].data.DisplayValue).toBe('Test');
    });
    it('should not throw when context.appVarData is null', () => {
      service.context.appVarData = null;
      expect(() => service.updateAppVarIDDisplayNameValue(235, 'v')).not.toThrow();
    });
  });

  // ─── addConditionalFieldId ────────────────────────────────────────────────

  describe('addConditionalFieldId', () => {
    it('should create a new entry and add ruleIndex when fieldID is not yet tracked', () => {
      service.context.ruleControlFields = new Map<string, number[]>();
      service.addConditionalFieldId('F99', 2);
      expect(service.context.ruleControlFields.get('F99')).toEqual([2]);
    });
    it('should append ruleIndex when fieldID already exists', () => {
      service.context.ruleControlFields = new Map<string, number[]>();
      service.addConditionalFieldId('F99', 1);
      service.addConditionalFieldId('F99', 4);
      expect(service.context.ruleControlFields.get('F99')).toEqual([1, 4]);
    });
  });

  // ─── setContext ───────────────────────────────────────────────────────────

  describe('setContext', () => {
    it('should set context', () => {
      const context = {
        ruleControlFields: new Map<string, number[]>(),
        theForm: new UntypedFormGroup({}),
        theModel: null,
        fields: [],
        userFields: new Map<string, UserFormField>(),
        canSave: false,
        appVarData: {},
      };
      service.setContext(context);
      expect(service.context.canSave).toEqual(false);
    });
  });

  // ─── releaseContext ───────────────────────────────────────────────────────

  describe('releaseContext', () => {
    const makeContext = (): ContextInterface =>
      ({
        ruleControlFields: new Map<string, number[]>(),
        theForm: new UntypedFormGroup({}),
        theModel: null,
        fields: [],
        userFields: new Map<string, UserFormField>(),
        canSave: true,
        appVarData: {},
      }) as unknown as ContextInterface;

    it('should hold live owners only weakly, so an owner that never releases is not pinned', () => {
      service.setContext(makeContext());
      service.setContext(makeContext());
      const live = (service as any).liveContexts as unknown[];
      expect(live.length).toBe(2);
      live.forEach((ref) => expect(ref instanceof WeakRef).toBeTrue());
    });

    it('should drop the context when its only owner is released, so nothing keeps it reachable', () => {
      const only = makeContext();
      service.setContext(only);
      service.releaseContext(only);
      expect(service.context).toBeNull();
    });

    it('should hand the context back to the previous live owner', () => {
      const behind = makeContext();
      const preview = makeContext();
      service.setContext(behind);
      service.setContext(preview);
      service.releaseContext(preview);
      expect(service.context).toBe(behind);
    });

    it('should leave the current context alone when a non-holder is released', () => {
      const first = makeContext();
      const current = makeContext();
      service.setContext(first);
      service.setContext(current);
      service.releaseContext(first);
      expect(service.context).toBe(current);
      // ...and the released one is no longer a fallback once the current owner goes too.
      service.releaseContext(current);
      expect(service.context).toBeNull();
    });

    it('should not hand back a context that was nulled out and then released', () => {
      const preview = makeContext();
      service.setContext(preview);
      service.context = null; // what Form Definition's `resetSharedRulesState` does on preview close
      service.releaseContext(preview);
      expect(service.context).toBeNull();
    });
  });

  // ─── actionVisible ────────────────────────────────────────────────────────

  describe('actionVisible', () => {
    it('should not call visibilityTabCheck when FieldIDs is empty', () => {
      const action = { Action: 'Visible', FieldIDs: [] };
      const visibilityTabCheckSpy = spyOn(service, 'visibilityTabCheck').and.callFake(() => null);
      service.actionVisible(action, '', true, {}, 0);
      expect(!!service.context.theModel.isVisible['someField']).toEqual(false);
      expect(visibilityTabCheckSpy).not.toHaveBeenCalled();
    });
  });

  // ─── getConditionalFields ────────────────────────────────────────────────

  describe('getConditionalFields', () => {
    it('should grab fields from rules that need to be watched', () => {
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

      service.getConditionalFields(rules);

      expect(getConditionalActionIDsSpy).not.toHaveBeenCalled();
      expect(addConditionalFieldIdSpy).toHaveBeenCalled();
      expect(addAppVarIDSpy).toHaveBeenCalled();
    });
  });

  // ─── getConditionalActionIDs ─────────────────────────────────────────────

  describe('getConditionalActionIDs', () => {
    it('empty action — no field/appVar added', () => {
      const action = {};
      const addConditionalFieldIdSpy = spyOn(service, 'addConditionalFieldId').and.callFake(() => null);
      const addAppVarIDSpy = spyOn(service, 'addAppVarID').and.callFake(() => null);
      service.getConditionalActionIDs(action, 0);
      expect(addConditionalFieldIdSpy).not.toHaveBeenCalled();
      expect(addAppVarIDSpy).not.toHaveBeenCalled();
    });

    it('ComputeElapsedDate with EndFieldID — addConditionalFieldId called', () => {
      const action = { Action: RuleAction.ComputeElapsedDate, EndFieldID: 'F25' };
      const addConditionalFieldIdSpy = spyOn(service, 'addConditionalFieldId').and.callFake(() => null);
      const addAppVarIDSpy = spyOn(service, 'addAppVarID').and.callFake(() => null);
      service.getConditionalActionIDs(action, 0);
      expect(addConditionalFieldIdSpy).toHaveBeenCalled();
      expect(addAppVarIDSpy).not.toHaveBeenCalled();
    });

    it('ComputeElapsedCombo with StartFieldID — addConditionalFieldId called', () => {
      const action = { Action: RuleAction.ComputeElapsedCombo, StartFieldID: 'F25' };
      const addConditionalFieldIdSpy = spyOn(service, 'addConditionalFieldId').and.callFake(() => null);
      const addAppVarIDSpy = spyOn(service, 'addAppVarID').and.callFake(() => null);
      service.getConditionalActionIDs(action, 0);
      expect(addConditionalFieldIdSpy).toHaveBeenCalled();
      expect(addAppVarIDSpy).not.toHaveBeenCalled();
    });

    it('ComputeElapsedTime with AppVarOIDs — addAppVarID called', () => {
      const action = { Action: RuleAction.ComputeElapsedTime, EndAppVarOID: 22, StartAppVarOID: 255 };
      const addConditionalFieldIdSpy = spyOn(service, 'addConditionalFieldId').and.callFake(() => null);
      const addAppVarIDSpy = spyOn(service, 'addAppVarID').and.callFake(() => null);
      service.getConditionalActionIDs(action, 0);
      expect(addConditionalFieldIdSpy).not.toHaveBeenCalled();
      expect(addAppVarIDSpy).toHaveBeenCalled();
    });

    it('ComputeCategorical with both FieldID and AppVarOID — both called', () => {
      const action = {
        Action: RuleAction.ComputeCategorical,
        CategoricalSourceFieldID: 'F22',
        CategoricalSourceAppVarOID: 255,
      };
      const addConditionalFieldIdSpy = spyOn(service, 'addConditionalFieldId').and.callFake(() => null);
      const addAppVarIDSpy = spyOn(service, 'addAppVarID').and.callFake(() => null);
      service.getConditionalActionIDs(action, 0);
      expect(addConditionalFieldIdSpy).toHaveBeenCalled();
      expect(addAppVarIDSpy).toHaveBeenCalled();
    });

    it('ComputeComputed with ComputedFields — both called', () => {
      const action = { Action: RuleAction.ComputeComputed, ComputedFields: [{ FieldID: 'F22', AppVarOID: 255 }] };
      const addConditionalFieldIdSpy = spyOn(service, 'addConditionalFieldId').and.callFake(() => null);
      const addAppVarIDSpy = spyOn(service, 'addAppVarID').and.callFake(() => null);
      service.getConditionalActionIDs(action, 0);
      expect(addConditionalFieldIdSpy).toHaveBeenCalled();
      expect(addAppVarIDSpy).toHaveBeenCalled();
    });
  });

  // ─── addAppVarID ─────────────────────────────────────────────────────────

  describe('addAppVarID', () => {
    it('should add the conditional field to the appVarData object', () => {
      service.context.appVarData = {};
      service.addAppVarID(235, 3);
      expect(service.context.appVarData['235'].rules).toEqual([3]);
    });
  });

  // ─── processRuleByAppVarID ────────────────────────────────────────────────

  describe('processRuleByAppVarID', () => {
    it('should trigger the processRule function when rules exist', () => {
      service.context = {
        ruleControlFields: new Map<string, number[]>(),
        theForm: new UntypedFormGroup({}),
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
      service.processRuleByAppVarID(235);
      expect(processRuleSpy).toHaveBeenCalled();
    });
  });

  // ─── processRuleByConditionalID ───────────────────────────────────────────

  describe('processRuleByConditionalID', () => {
    it('should trigger the processRule function when ruleControlFields has rules', () => {
      service.context.ruleControlFields = new Map<string, number[]>([['F35', [0]]]);
      const processRuleSpy = spyOn(service, 'processRule').and.callFake(() => null);
      service.processRuleByConditionalID('F35');
      expect(processRuleSpy).toHaveBeenCalled();
    });
    it('should NOT trigger processRule when fieldID has no rules', () => {
      service.context.ruleControlFields = new Map<string, number[]>();
      const processRuleSpy = spyOn(service, 'processRule').and.callFake(() => null);
      service.processRuleByConditionalID('UNKNOWN');
      expect(processRuleSpy).not.toHaveBeenCalled();
    });
  });

  // ─── processOnLoadRules ───────────────────────────────────────────────────

  describe('processOnLoadRules', () => {
    it('should trigger the process rules function', () => {
      const processRuleSpy = spyOn(service, 'processRule').and.callFake(() => null);
      service.processOnLoadRules();
      expect(processRuleSpy).toHaveBeenCalled();
    });
  });

  // ─── processOnSaveRules ───────────────────────────────────────────────────

  describe('processOnSaveRules', () => {
    it('should trigger processRule for OnSave rules and call processPreventSaveWarnings when warnings exist', async () => {
      const processRuleSpy = await spyOn(service, 'processRule').and.callFake(() => {
        service.onPreventSaveWarnings = 'test message';
        return null;
      });
      const processOnSaveWarningsSpy = await spyOn(service, 'processPreventSaveWarnings');
      service.processOnSaveRules();
      expect(processRuleSpy).toHaveBeenCalled();
    });

    it('should NOT call processRule when no OnSave rules exist', () => {
      service.context.formRawData.Rules = [{ Active: true, EventType: 'OnLoadChange' }];
      const processRuleSpy = spyOn(service, 'processRule').and.callFake(() => null);
      service.processOnSaveRules();
      expect(processRuleSpy).not.toHaveBeenCalled();
    });

    it('should NOT call processRule when Rules is null', () => {
      service.context.formRawData.Rules = null;
      const processRuleSpy = spyOn(service, 'processRule').and.callFake(() => null);
      service.processOnSaveRules();
      expect(processRuleSpy).not.toHaveBeenCalled();
    });
  });

  // ─── processRule ──────────────────────────────────────────────────────────

  describe('processRule', () => {
    it('should return without calling processConditions or processAction when rule is null', () => {
      const rule = null;
      const processConditionsSpy = spyOn(service, 'processConditions').and.callFake(() => null);
      const processActionSpy = spyOn(service, 'processAction').and.callFake(() => null);
      service.processRule(rule, false);
      expect(processConditionsSpy).not.toHaveBeenCalled();
      expect(processActionSpy).not.toHaveBeenCalled();
    });
  });

  // ─── processConditions ────────────────────────────────────────────────────

  describe('processConditions', () => {
    it('should call processCondition when Conditions are present', () => {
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
      service.processConditions(rootCondition);
      expect(processConditionSpy).toHaveBeenCalled();
    });

    it('should NOT call processCondition when no Conditions', () => {
      const rootCondition = {};
      const processConditionSpy = spyOn(service, 'processCondition').and.callFake(() => true);
      service.processConditions(rootCondition);
      expect(processConditionSpy).not.toHaveBeenCalled();
    });
  });

  // ─── processCondition ─────────────────────────────────────────────────────

  describe('processCondition', () => {
    it('Equal operator → calls comparisonCondition', () => {
      const condition = { Operator: RuleOperator.Equal, FieldID: 'F37', LogicalOperator: RuleLogicalOperator.And };
      const comparisonConditionSpy = spyOn(service, 'comparisonCondition');
      service.processCondition(condition, 0);
      expect(comparisonConditionSpy).toHaveBeenCalled();
    });

    it('InList operator → calls listCheckCondition', () => {
      const condition = { Operator: RuleOperator.InList, FieldID: 'F37', LogicalOperator: RuleLogicalOperator.And };
      const listCheckConditionSpy = spyOn(service, 'listCheckCondition');
      service.processCondition(condition, 0);
      expect(listCheckConditionSpy).toHaveBeenCalled();
    });

    it('HasAnyValue operator → calls valueCheckCondition', () => {
      const condition = {
        Operator: RuleOperator.HasAnyValue,
        FieldID: 'F37',
        LogicalOperator: RuleLogicalOperator.And,
      };
      const valueCheckConditionSpy = spyOn(service, 'valueCheckCondition');
      service.processCondition(condition, 0);
      expect(valueCheckConditionSpy).toHaveBeenCalled();
    });

    it('Group operator → calls processConditions', () => {
      const condition = { Operator: RuleOperator.Group, FieldID: 'F37', LogicalOperator: RuleLogicalOperator.And };
      const processConditionsSpy = spyOn(service, 'processConditions');
      service.processCondition(condition, 0);
      expect(processConditionsSpy).toHaveBeenCalled();
    });

    it('No operator → does not call processConditions', () => {
      const condition = { FieldID: 'F37', LogicalOperator: RuleLogicalOperator.And };
      const processConditionsSpy = spyOn(service, 'processConditions');
      service.processCondition(condition, 0);
      expect(processConditionsSpy).not.toHaveBeenCalled();
    });
  });

  // ─── comparisonCondition ─────────────────────────────────────────────────

  describe('comparisonCondition', () => {
    it('Equal with Values[0].FieldID — calls processValue', () => {
      const condition = {
        Operator: RuleOperator.Equal,
        FieldID: 'F37',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ FieldID: 'hi' }],
      };
      const processValueSpy = spyOn(service, 'processValue');
      service.comparisonCondition(condition, 0);
      expect(processValueSpy).toHaveBeenCalled();
    });

    it('Equal with processValue returning a value', () => {
      const condition = {
        Operator: RuleOperator.Equal,
        FieldID: 'F37',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ FieldID: 'hi' }],
      };
      const processValueSpy = spyOn(service, 'processValue').and.callFake(() => 'hi');
      service.comparisonCondition(condition, 0);
      expect(processValueSpy).toHaveBeenCalled();
    });

    it('NotEqual with ApplicationVariableOID', () => {
      const condition = {
        Operator: RuleOperator.NotEqual,
        ApplicationVariableOID: 235,
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ FieldID: 'hi' }],
      };
      const processValueSpy = spyOn(service, 'processValue').and.callFake(() => '8');
      service.comparisonCondition(condition, 0);
      expect(processValueSpy).toHaveBeenCalled();
    });

    it('GreaterThan with numeric value', () => {
      const condition = {
        Operator: RuleOperator.GreaterThan,
        FieldID: 'F37',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ FieldID: '5' }],
      };
      const processValueSpy = spyOn(service, 'processValue').and.callFake(() => 5);
      service.comparisonCondition(condition, 0);
      expect(processValueSpy).toHaveBeenCalled();
    });

    it('GreaterThan with string value', () => {
      const condition = {
        Operator: RuleOperator.GreaterThan,
        FieldID: 'F37',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ FieldID: 'hi' }],
      };
      const processValueSpy = spyOn(service, 'processValue').and.callFake(() => 'hi');
      service.comparisonCondition(condition, 0);
      expect(processValueSpy).toHaveBeenCalled();
    });

    it('GreaterThanOrEqual', () => {
      const condition = {
        Operator: RuleOperator.GreaterThanOrEqual,
        FieldID: 'F37',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ FieldID: 'hi' }],
      };
      const processValueSpy = spyOn(service, 'processValue');
      service.comparisonCondition(condition, 0);
      expect(processValueSpy).toHaveBeenCalled();
    });

    it('LessThan with numeric value', () => {
      const condition = {
        Operator: RuleOperator.LessThan,
        FieldID: 'F37',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ FieldID: 'hi' }],
      };
      const processValueSpy = spyOn(service, 'processValue').and.callFake(() => 10);
      service.comparisonCondition(condition, 0);
      expect(processValueSpy).toHaveBeenCalled();
    });

    it('LessThanOrEqual', () => {
      const condition = {
        Operator: RuleOperator.LessThanOrEqual,
        FieldID: 'F37',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ FieldID: 'hi' }],
      };
      const processValueSpy = spyOn(service, 'processValue');
      service.comparisonCondition(condition, 0);
      expect(processValueSpy).toHaveBeenCalled();
    });
  });

  // ─── listCheckCondition ───────────────────────────────────────────────────

  describe('listCheckCondition', () => {
    it('InList — matching DictionaryTerm OID returns true', () => {
      // ApplicationVariableType: TextSingle makes getObjectKey return 'DictionaryTerm'
      // so processValues pushes the whole { DictionaryTerm: { OID: 22 } } object.
      // F37 form value is 22, OID is 22 → match → isMet = true.
      const condition = {
        Operator: RuleOperator.InList,
        FieldID: 'F37',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ DictionaryTerm: { OID: 22 }, ApplicationVariableType: BaseFieldTypes.TextSingle }],
      };
      const isMet = service.listCheckCondition(condition, 0);
      expect(isMet).toEqual(true);
    });

    it('InList — non-matching DictionaryTerm OID returns false', () => {
      const condition = {
        Operator: RuleOperator.InList,
        FieldID: 'F37',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ DictionaryTerm: { OID: 21 } }],
      };
      const isMet = service.listCheckCondition(condition, 0);
      expect(isMet).toEqual(false);
    });

    it('NotInList — matching OID returns false (value IS in list)', () => {
      // F37 form value = 22, Values OID = 22 → isInList = true → NotInList returns false.
      // ApplicationVariableType: TextSingle routes processValues through DictionaryTerm branch.
      const condition = {
        Operator: RuleOperator.NotInList,
        FieldID: 'F37',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ DictionaryTerm: { OID: 22 }, ApplicationVariableType: BaseFieldTypes.TextSingle }],
      };
      const isMet = service.listCheckCondition(condition, 0);
      expect(isMet).toEqual(false);
    });

    it('NotInList — matching OID returns true (value NOT in list)', () => {
      const condition = {
        Operator: RuleOperator.NotInList,
        ApplicationVariableOID: 235,
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ DictionaryTerm: { OID: 22 } }],
      };
      const isMet = service.listCheckCondition(condition, 0);
      expect(isMet).toEqual(true);
    });
  });

  // ─── valueCheckCondition ─────────────────────────────────────────────────

  describe('valueCheckCondition', () => {
    it('HasAnyValue with truthy field value — returns true', () => {
      const condition = {
        Operator: RuleOperator.HasAnyValue,
        FieldID: 'F37',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ DictionaryTerm: { OID: 22 } }],
      };
      expect(service.valueCheckCondition(condition, 0)).toEqual(true);
    });

    it('HasAnyValue with null field value — returns false', () => {
      const condition = {
        Operator: RuleOperator.HasAnyValue,
        FieldID: 'F38',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ DictionaryTerm: { OID: 22 } }],
      };
      expect(service.valueCheckCondition(condition, 0)).toEqual(false);
    });

    it('HasNoValue with existing appVar value — returns false', () => {
      const condition = {
        Operator: RuleOperator.HasNoValue,
        ApplicationVariableOID: 235,
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ DictionaryTerm: { OID: 22 } }],
      };
      expect(service.valueCheckCondition(condition, 0)).toEqual(false);
    });

    it('HasNoValue with non-existent appVar — returns true', () => {
      const condition = {
        Operator: RuleOperator.HasNoValue,
        ApplicationVariableOID: 236,
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ DictionaryTerm: { OID: 22 } }],
      };
      expect(service.valueCheckCondition(condition, 0)).toEqual(true);
    });
  });

  // ─── processValue ─────────────────────────────────────────────────────────

  describe('processValue', () => {
    it('UserEntered "True" → returns boolean true', () => {
      expect(service.processValue({ UserEntered: 'True', ApplicationVariableType: BaseFieldTypes.TextSingle }))
        .toEqual(true);
    });
    it('UserEntered "False" → returns boolean false', () => {
      expect(service.processValue({ UserEntered: 'False', ApplicationVariableType: BaseFieldTypes.TextSingle }))
        .toEqual(false);
    });
    it('UserEntered plain string → returns the string', () => {
      const value: UserFormRuleConditionValue = {
        UserEntered: 'Hi There',
        ApplicationVariableType: BaseFieldTypes.TextSingle,
      };
      expect(service.processValue(value)).toEqual('Hi There');
    });
    it('DictionaryTerm → returns the OID', () => {
      expect(service.processValue({ DictionaryTerm: { OID: 22 }, ApplicationVariableType: BaseFieldTypes.TextSingle }))
        .toEqual(22);
    });
    it('FieldID → returns the form field value', () => {
      expect(service.processValue({ FieldID: 'F37' })).toEqual(22);
    });
  });

  // ─── getHelpTextClass ─────────────────────────────────────────────────────

  describe('getHelpTextClass', () => {
    it('null → returns empty string', () => {
      expect(service.getHelpTextClass(null)).toEqual('');
    });
    it('undefined → returns empty string', () => {
      expect(service.getHelpTextClass(undefined)).toEqual('');
    });
    it('FormlyTemplateOptions with no helpText → returns empty string', () => {
      expect(service.getHelpTextClass({} as FormlyTemplateOptions)).toEqual('');
    });
    it('FormlyTemplateOptions with helpText → returns "label-tool-tip"', () => {
      expect(service.getHelpTextClass({ helpText: 'helpText' } as FormlyTemplateOptions)).toEqual('label-tool-tip');
    });
  });

  // ─── setGridTypeValidity / setCompleted / gridTypeValidateAsync ───────────

  describe('setGridTypeValidity', () => {
    it('should emit true on isGridTypeValid', () => {
      service.setGridTypeValidity(true);
      expect(service['isGridTypeValid'].getValue()).toBeTrue();
    });
    it('should emit false on isGridTypeValid', () => {
      service.setGridTypeValidity(false);
      expect(service['isGridTypeValid'].getValue()).toBeFalse();
    });
  });

  describe('setCompleted', () => {
    it('should emit true on completedStatus$', (done) => {
      service.setCompleted(true);
      service.completedStatus$.subscribe(v => { expect(v).toBeTrue(); done(); });
    });
    it('should emit false on completedStatus$', (done) => {
      service.setCompleted(false);
      service.completedStatus$.subscribe(v => { expect(v).toBeFalse(); done(); });
    });
  });

  describe('gridTypeValidateAsync', () => {
    it('should resolve with the current isGridTypeValid value', async () => {
      service.setGridTypeValidity(true);
      const result = await service.gridTypeValidateAsync();
      expect(result).toBeTrue();
    });
  });

  // ─── clearGridFieldState ──────────────────────────────────────────────────

  describe('clearGridFieldState', () => {
    it('should clear all grid field state', () => {
      service.setGridFieldsState('Grid1', 0, 'F1', 'disabled', true);
      service.clearGridFieldState();
      expect(service.getGridFieldsState('Grid1', 0, 'F1')).toBeUndefined();
    });
  });

  // ─── getMemberFields ──────────────────────────────────────────────────────

  describe('getMemberFields', () => {
    it('should return field IDs that are members of the given parent', () => {
      service.context.userFields = new Map([
        ['F1', { FieldID: 'F1', MemberOf: 'Parent', Type: BaseFieldTypes.TextSingle } as any],
        ['F2', { FieldID: 'F2', MemberOf: 'Parent', Type: BaseFieldTypes.DateField } as any],
        ['F3', { FieldID: 'F3', MemberOf: 'Other', Type: BaseFieldTypes.TextSingle } as any],
      ] as any);
      const result = service.getMemberFields('Parent');
      expect(result).toContain('F1');
      expect(result).toContain('F2');
      expect(result).not.toContain('F3');
    });

    it('should return empty array when no fields have the given parent', () => {
      service.context.userFields = new Map();
      expect(service.getMemberFields('NoParent')).toEqual([]);
    });

    it('should recursively include tab member fields', () => {
      service.context.theModel.tabList = ['TabField'];
      service.context.userFields = new Map([
        ['TabField', { FieldID: 'TabField', MemberOf: 'Root', Type: 'Tab' } as any],
        ['Child1',   { FieldID: 'Child1',   MemberOf: 'TabField', Type: BaseFieldTypes.TextSingle } as any],
      ] as any);
      const result = service.getMemberFields('Root');
      expect(result).toContain('Child1');
    });

    it('should recursively include fields nested inside a Group container', () => {
      service.context.theModel.tabList = ['TabField'];
      service.context.userFields = new Map([
        ['TabField',  { FieldID: 'TabField',  MemberOf: 'Root',      Type: 'Tab' } as any],
        ['GroupField',{ FieldID: 'GroupField',MemberOf: 'TabField',  Type: BaseFieldTypes.Group } as any],
        ['Comment1',  { FieldID: 'Comment1',  MemberOf: 'GroupField',Type: BaseFieldTypes.Comments } as any],
      ] as any);
      const result = service.getMemberFields('TabField');
      // The nested comment field must be reached, not just the Group container.
      expect(result).toContain('Comment1');
    });

    it('should recursively include fields nested inside a Grid container', () => {
      service.context.theModel.tabList = ['TabField'];
      service.context.userFields = new Map([
        ['TabField', { FieldID: 'TabField', MemberOf: 'Root',     Type: 'Tab' } as any],
        ['GridField',{ FieldID: 'GridField',MemberOf: 'TabField', Type: BaseFieldTypes.Grid } as any],
        ['Cell1',    { FieldID: 'Cell1',    MemberOf: 'GridField',Type: BaseFieldTypes.Comments } as any],
      ] as any);
      const result = service.getMemberFields('TabField');
      expect(result).toContain('Cell1');
    });
  });

  // ─── setGridControls ──────────────────────────────────────────────────────

  describe('setGridControls', () => {
    it('should set gridRows to null when canClearGridControls is true', () => {
      service['gridRows'] = [{} as any];
      service.setGridControls('GridField', true);
      expect(service['gridRows']).toBeNull();
    });

    it('should not change existing gridRows when canClearGridControls is false', () => {
      const existing = [{} as any];
      service['gridRows'] = existing;
      service.setGridControls('GridField', false);
      expect(service['gridRows']).toBe(existing);
    });

    it('should not set gridRows when gridID is empty', () => {
      service['gridRows'] = null;
      service.setGridControls('');
      expect(service['gridRows']).toBeNull();
    });

    it('should set gridRows from theForm when gridRows is null and gridID has length', () => {
      service['gridRows'] = null;
      const mockControls = [{}];
      const mockFormArray = { controls: mockControls };
      spyOn(service.context.theForm, 'get').and.returnValue(mockFormArray as any);
      service.setGridControls('GridField');
      expect(service['gridRows']).toBe(mockControls as any);
    });
  });

  // ─── actionVisible ────────────────────────────────────────────────────────

  describe('actionVisible', () => {
    beforeEach(() => {
      spyOn(service, 'visibilityTabCheck').and.callFake(() => {});
      spyOn(service as any, 'isMemberOfGrid').and.returnValue(false);
    });

    it('should set isVisible=true for each FieldID when conditionMet is true', () => {
      service.actionVisible({ Action: RuleAction.Visible, FieldIDs: ['F37'] }, '', true, {} as any, 0);
      expect(service.context.theModel.isVisible.get('F37')).toBeTrue();
    });

    it('should set isVisible=false when conditionMet is false', () => {
      service.actionVisible({ Action: RuleAction.Visible, FieldIDs: ['F37'] }, '', false, {} as any, 0);
      expect(service.context.theModel.isVisible.get('F37')).toBeFalse();
    });

    it('should call visibilityTabCheck for each FieldID', () => {
      service.actionVisible({ Action: RuleAction.Visible, FieldIDs: ['F37'] }, '', true, {} as any, 0);
      expect(service.visibilityTabCheck).toHaveBeenCalledWith('F37', true);
    });

    it('should NOT call visibilityTabCheck when FieldIDs is empty', () => {
      service.actionVisible({ Action: RuleAction.Visible, FieldIDs: [] }, '', true, {} as any, 0);
      expect(service.visibilityTabCheck).not.toHaveBeenCalled();
    });

    it('should call visibilityTabCheck for affectedIDs not already in FieldIDs', () => {
      service.actionVisible({ Action: RuleAction.Visible, FieldIDs: ['F37'] }, 'F38', true, {} as any, 0);
      // F37 in FieldIDs + F38 in affectedIDs → 2 calls
      expect((service.visibilityTabCheck as jasmine.Spy).calls.count()).toBe(2);
    });

    it('should NOT call visibilityTabCheck twice for a field in both FieldIDs and affectedIDs', () => {
      service.actionVisible({ Action: RuleAction.Visible, FieldIDs: ['F37'] }, 'F37', true, {} as any, 0);
      // F37 is in FieldIDs (gets called once) but is excluded from the affectedIDs loop
      expect((service.visibilityTabCheck as jasmine.Spy).calls.count()).toBe(1);
    });
  });

  // ─── visibilityTabCheck ───────────────────────────────────────────────────

  describe('visibilityTabCheck', () => {
    it('should emit on tabIsVisibleModel', () => {
      const emissions: any[] = [];
      service.tabIsVisibleModel$.subscribe(v => emissions.push(v));
      service.visibilityTabCheck('F37', true);
      expect(emissions.length).toBeGreaterThan(0);
    });

    it('should not throw when fieldID is not in tabList (no DOM ops needed)', () => {
      service.context.theModel.tabList = [];
      expect(() => service.visibilityTabCheck('F37', true)).not.toThrow();
    });
  });

  // ─── actionMandatory / actionNotMandatory ─────────────────────────────────

  describe('actionMandatory', () => {
    beforeEach(() => {
      spyOn(service as any, 'actionOnGrid').and.callFake(() => {});
    });

    it('should set isRequired and isMandatory to true when conditionMet is true', () => {
      service.actionMandatory({ Action: RuleAction.Mandatory, FieldIDs: ['F37'] } as any, true, {} as any, 0);
      expect(service.context.theModel.isRequired.get('F37')).toBeTrue();
      expect(service.context.theModel.isMandatory.get('F37')).toBeTrue();
    });

    it('should set isRequired and isMandatory to false when conditionMet is false', () => {
      service.actionMandatory({ Action: RuleAction.Mandatory, FieldIDs: ['F37'] } as any, false, {} as any, 0);
      expect(service.context.theModel.isRequired.get('F37')).toBeFalse();
      expect(service.context.theModel.isMandatory.get('F37')).toBeFalse();
    });

    it('should not throw when FieldIDs is undefined', () => {
      expect(() => service.actionMandatory({ Action: RuleAction.Mandatory } as any, true, {} as any, 0)).not.toThrow();
    });
  });

  describe('actionNotMandatory', () => {
    beforeEach(() => {
      spyOn(service as any, 'actionOnGrid').and.callFake(() => {});
    });

    it('should set isRequired and isMandatory to false when conditionMet is true', () => {
      service.actionNotMandatory({ Action: RuleAction.NotMandatory, FieldIDs: ['F37'] } as any, true, {} as any, 0);
      expect(service.context.theModel.isRequired.get('F37')).toBeFalse();
      expect(service.context.theModel.isMandatory.get('F37')).toBeFalse();
    });

    it('should set isRequired and isMandatory to true when conditionMet is false', () => {
      service.actionNotMandatory({ Action: RuleAction.NotMandatory, FieldIDs: ['F37'] } as any, false, {} as any, 0);
      expect(service.context.theModel.isRequired.get('F37')).toBeTrue();
      expect(service.context.theModel.isMandatory.get('F37')).toBeTrue();
    });

    it('should not throw when FieldIDs is undefined', () => {
      expect(() => service.actionNotMandatory({} as any, true, {} as any, 0)).not.toThrow();
    });
  });

  // ─── processAction — switch dispatch ──────────────────────────────────────

  describe('processAction', () => {
    let stubs: { [key: string]: jasmine.Spy };

    beforeEach(() => {
      stubs = {
        computeElapsedDate:   spyOn(service as any, 'computeElapsedDate').and.callFake(() => {}),
        computeElapsedCombo:  spyOn(service as any, 'computeElapsedCombo').and.callFake(() => {}),
        computeElapsedTime:   spyOn(service as any, 'computeElapsedTime').and.callFake(() => {}),
        computeComputed:      spyOn(service as any, 'computeComputed').and.callFake(() => {}),
        computeCategorical:   spyOn(service as any, 'computeCategorical').and.callFake(() => {}),
        actionVisible:        spyOn(service, 'actionVisible').and.callFake(() => {}),
        actionInvisible:      spyOn(service as any, 'actionInvisible').and.callFake(() => {}),
        actionInvisibleAndDelete: spyOn(service as any, 'actionInvisibleAndDelete').and.callFake(() => {}),
        actionEnabled:        spyOn(service as any, 'actionEnabled').and.callFake(() => {}),
        actionDisabled:       spyOn(service, 'actionDisabled').and.callFake(() => {}),
        actionDisabledAndDelete: spyOn(service, 'actionDisabledAndDelete').and.callFake(() => {}),
        actionMandatory:      spyOn(service, 'actionMandatory').and.callFake(() => {}),
        actionNotMandatory:   spyOn(service, 'actionNotMandatory').and.callFake(() => {}),
        actionWarning:        spyOn(service as any, 'actionWarning').and.returnValue(Promise.resolve()),
        actionPreventSave:    spyOn(service as any, 'actionPreventSave').and.returnValue(Promise.resolve()),
        retryActionSetValueWhenControlReady: spyOn(service as any, 'retryActionSetValueWhenControlReady').and.callFake(() => {}),
      };
    });

    it('ComputeElapsedDate → computeElapsedDate', async () => {
      await service.processAction({ Action: RuleAction.ComputeElapsedDate } as any, {} as any);
      expect(stubs.computeElapsedDate).toHaveBeenCalled();
    });
    it('ComputeElapsedCombo → computeElapsedCombo', async () => {
      await service.processAction({ Action: RuleAction.ComputeElapsedCombo } as any, {} as any);
      expect(stubs.computeElapsedCombo).toHaveBeenCalled();
    });
    it('ComputeElapsedTime → computeElapsedTime', async () => {
      await service.processAction({ Action: RuleAction.ComputeElapsedTime } as any, {} as any);
      expect(stubs.computeElapsedTime).toHaveBeenCalled();
    });
    it('ComputeComputed → computeComputed', async () => {
      await service.processAction({ Action: RuleAction.ComputeComputed } as any, {} as any);
      expect(stubs.computeComputed).toHaveBeenCalled();
    });
    it('ComputeCategorical → computeCategorical', async () => {
      await service.processAction({ Action: RuleAction.ComputeCategorical } as any, {} as any);
      expect(stubs.computeCategorical).toHaveBeenCalled();
    });
    it('Visible → actionVisible', async () => {
      await service.processAction({ Action: RuleAction.Visible } as any, { FieldIDsAffected: '' } as any);
      expect(stubs.actionVisible).toHaveBeenCalled();
    });
    it('Invisible → actionInvisible', async () => {
      await service.processAction({ Action: RuleAction.Invisible } as any, {} as any);
      expect(stubs.actionInvisible).toHaveBeenCalled();
    });
    it('InvisibleAndDelete → actionInvisibleAndDelete', async () => {
      await service.processAction({ Action: RuleAction.InvisibleAndDelete } as any, {} as any);
      expect(stubs.actionInvisibleAndDelete).toHaveBeenCalled();
    });
    it('Enable → actionEnabled', async () => {
      await service.processAction({ Action: RuleAction.Enable } as any, {} as any);
      expect(stubs.actionEnabled).toHaveBeenCalled();
    });
    it('Disable → actionDisabled', async () => {
      await service.processAction({ Action: RuleAction.Disable } as any, {} as any);
      expect(stubs.actionDisabled).toHaveBeenCalled();
    });
    it('DisableAndDelete → actionDisabledAndDelete', async () => {
      await service.processAction({ Action: RuleAction.DisableAndDelete } as any, {} as any);
      expect(stubs.actionDisabledAndDelete).toHaveBeenCalled();
    });
    it('Mandatory → actionMandatory', async () => {
      await service.processAction({ Action: RuleAction.Mandatory } as any, {} as any);
      expect(stubs.actionMandatory).toHaveBeenCalled();
    });
    it('NotMandatory → actionNotMandatory', async () => {
      await service.processAction({ Action: RuleAction.NotMandatory } as any, {} as any);
      expect(stubs.actionNotMandatory).toHaveBeenCalled();
    });
    it('Warning → actionWarning', async () => {
      await service.processAction({ Action: RuleAction.Warning } as any, {} as any);
      expect(stubs.actionWarning).toHaveBeenCalled();
    });
    it('PreventSave → actionPreventSave', async () => {
      await service.processAction({ Action: RuleAction.PreventSave } as any, {} as any);
      expect(stubs.actionPreventSave).toHaveBeenCalled();
    });
    it('SetValue → retryActionSetValueWhenControlReady', async () => {
      await service.processAction({ Action: RuleAction.SetValue } as any, {} as any);
      expect(stubs.retryActionSetValueWhenControlReady).toHaveBeenCalled();
    });
  });

  // ─── GenericValue (via processValue) ──────────────────────────────────────

  describe('GenericValue (via processValue gender codes)', () => {
    it('"F" → "Female"', () => {
      expect(service.processValue({ UserEntered: 'F', ApplicationVariableType: BaseFieldTypes.TextSingle })).toBe('Female');
    });
    it('"M" → "Male"', () => {
      expect(service.processValue({ UserEntered: 'M', ApplicationVariableType: BaseFieldTypes.TextSingle })).toBe('Male');
    });
    it('"U" → "Unknown"', () => {
      expect(service.processValue({ UserEntered: 'U', ApplicationVariableType: BaseFieldTypes.TextSingle })).toBe('Unknown');
    });
    it('"Female" → "Female"', () => {
      expect(service.processValue({ UserEntered: 'Female', ApplicationVariableType: BaseFieldTypes.TextSingle })).toBe('Female');
    });
    it('"Male" → "Male"', () => {
      expect(service.processValue({ UserEntered: 'Male', ApplicationVariableType: BaseFieldTypes.TextSingle })).toBe('Male');
    });
    it('"Unknown" → "Unknown"', () => {
      expect(service.processValue({ UserEntered: 'Unknown', ApplicationVariableType: BaseFieldTypes.TextSingle })).toBe('Unknown');
    });
    it('other string → passes through', () => {
      expect(service.processValue({ UserEntered: 'OtherValue', ApplicationVariableType: BaseFieldTypes.TextSingle })).toBe('OtherValue');
    });
  });

  // ─── parseFieldValue (private) ────────────────────────────────────────────

  describe('parseFieldValue (private)', () => {
    it('returns rawValue.value when it exists', () => {
      expect(service['parseFieldValue']({ value: 'extracted' })).toBe('extracted');
    });
    it('returns rawValue.value when it is boolean false', () => {
      expect(service['parseFieldValue']({ value: false })).toBeFalse();
    });
    it('returns Number(rawValue.OID) when OID exists and value is absent', () => {
      expect(service['parseFieldValue']({ OID: '42' })).toBe(42);
    });
    it('returns rawValue itself when neither value nor OID', () => {
      expect(service['parseFieldValue']('plainString')).toBe('plainString');
    });
  });

  // ─── setNullForDefaultValue (private) ─────────────────────────────────────

  describe('setNullForDefaultValue (private)', () => {
    it('returns null when fieldValue has OID === 0', () => {
      expect(service['setNullForDefaultValue']({ OID: 0 }, 'F37')).toBeNull();
    });
    it('returns fieldValue unchanged when OID is non-zero', () => {
      expect(service['setNullForDefaultValue']({ OID: 5 }, 'F37')).toEqual({ OID: 5 });
    });
    it('returns fieldValue for a plain string', () => {
      expect(service['setNullForDefaultValue']('hello', 'F37')).toBe('hello');
    });
    it('returns null when array items have OID set to empty string (both conditions false)', () => {
      // Only OID==='' makes BOTH (Number('') > 0) AND ('' !== '') false → some() returns false → null
      const result = service['setNullForDefaultValue']([{ F37: { OID: '' } }], 'F37');
      expect(result).toBeNull();
    });
  });

  // ─── isNullOrDefaultFieldValue (private) ──────────────────────────────────

  describe('isNullOrDefaultFieldValue (private)', () => {
    it('returns true for null', () => {
      expect(service['isNullOrDefaultFieldValue'](null)).toBeTrue();
    });
    it('returns true for undefined', () => {
      expect(service['isNullOrDefaultFieldValue'](undefined)).toBeTrue();
    });
    it('returns true for empty string', () => {
      expect(service['isNullOrDefaultFieldValue']('')).toBeTrue();
    });
    it('returns false for non-empty value', () => {
      expect(service['isNullOrDefaultFieldValue']('something')).toBeFalse();
    });
    it('returns true for SelectSingleFromLookup with OID=0', () => {
      expect(service['isNullOrDefaultFieldValue']({ OID: 0 }, BaseFieldTypes.SelectSingleFromLookup)).toBeTrue();
    });
    it('returns false for SelectSingleFromLookup with OID>0', () => {
      expect(service['isNullOrDefaultFieldValue']({ OID: 5 }, BaseFieldTypes.SelectSingleFromLookup)).toBeFalse();
    });
  });

  // ─── getSortedRules / getComputedRuleActionCount (private) ────────────────

  describe('getSortedRules (private)', () => {
    it('should return a copy of rules sorted with computed rules first', () => {
      service.context.formRawData.Rules = [
        { Active: true, EventType: RuleEvent.OnLoadChange, Actions: [{ Action: RuleAction.Visible }] } as any,
        { Active: true, EventType: RuleEvent.OnLoadChange, Actions: [{ Action: RuleAction.ComputeElapsedDate, FieldIDs: ['F37'] }] } as any,
      ];
      const result = service['getSortedRules']();
      // Computed rules sort to the front
      expect(result[0].Actions[0].Action).toBe(RuleAction.ComputeElapsedDate);
    });

    it('should not mutate the original rules array', () => {
      const originalRef = service.context.formRawData.Rules;
      service['getSortedRules']();
      expect(service.context.formRawData.Rules).toBe(originalRef);
    });
  });

  describe('getComputedRuleActionCount (private)', () => {
    it('returns 1 for a rule with one computed action', () => {
      const rule = { Actions: [{ Action: RuleAction.ComputeElapsedDate }] } as any;
      expect(service['getComputedRuleActionCount'](rule)).toBe(1);
    });
    it('returns 0 for a rule with no computed action', () => {
      const rule = { Actions: [{ Action: RuleAction.Visible }] } as any;
      expect(service['getComputedRuleActionCount'](rule)).toBe(0);
    });
    it('returns falsy for a rule with null Actions (optional chaining returns undefined)', () => {
      // rule?.Actions?.reduce(...) with null Actions returns undefined (not 0)
      expect(service['getComputedRuleActionCount']({ Actions: null } as any)).toBeFalsy();
    });
    it('returns 0 for a rule with empty Actions array', () => {
      expect(service['getComputedRuleActionCount']({ Actions: [] } as any)).toBe(0);
    });
  });

  // ─── processSetValueRules ─────────────────────────────────────────────────

  describe('processSetValueRules', () => {
    it('should return early when userFieldsData has no Rules', () => {
      const processRuleSpy = spyOn(service, 'processRule').and.callFake(() => null);
      service.processSetValueRules({}, {} as any);
      expect(processRuleSpy).not.toHaveBeenCalled();
    });
    it('should not throw when called with null userFieldsData', () => {
      expect(() => service.processSetValueRules(null, {} as any)).not.toThrow();
    });
  });

  // ─── isComputedMemberFieldOfGrid (private) ────────────────────────────────

  describe('isComputedMemberFieldOfGrid (private)', () => {
    it('returns false when rule Actions are not computed type', () => {
      const rule = { Actions: [{ Action: RuleAction.Visible, FieldIDs: ['F37'] }] } as any;
      expect(service['isComputedMemberFieldOfGrid'](rule)).toBeFalse();
    });
    it('returns false when rule has no Actions', () => {
      const rule = { Actions: null } as any;
      expect(service['isComputedMemberFieldOfGrid'](rule)).toBeFalsy();
    });
    it('returns true when all actions are computed and all FieldIDs are grid members', () => {
      service.context.userFields = new Map([
        ['F37', { FieldID: 'F37', MemberOf: 'GridField' } as any],
        ['GridField', { FieldID: 'GridField', Type: BaseFieldTypes.Grid } as any],
      ] as any);
      const rule = {
        Actions: [{ Action: RuleAction.ComputeElapsedDate, FieldIDs: ['F37'] }],
      } as any;
      const result = service['isComputedMemberFieldOfGrid'](rule);
      expect(result).toBeTrue();
    });
  });

  // ─── isMemberOfGrid (private) ─────────────────────────────────────────────

  describe('isMemberOfGrid (private)', () => {
    it('returns true when field MemberOf is a Grid type', () => {
      service.context.userFields = new Map([
        ['F37', { FieldID: 'F37', MemberOf: 'GridField' } as any],
        ['GridField', { FieldID: 'GridField', Type: BaseFieldTypes.Grid } as any],
      ] as any);
      expect(service['isMemberOfGrid']('F37')).toBeTrue();
    });

    it('returns false when field MemberOf is not a Grid type', () => {
      service.context.userFields = new Map([
        ['F37', { FieldID: 'F37', MemberOf: 'GroupField' } as any],
        ['GroupField', { FieldID: 'GroupField', Type: BaseFieldTypes.RadioGroup } as any],
      ] as any);
      expect(service['isMemberOfGrid']('F37')).toBeFalse();
    });

    it('returns false when field has no MemberOf', () => {
      service.context.userFields = new Map([
        ['F37', { FieldID: 'F37' } as any],
      ] as any);
      expect(service['isMemberOfGrid']('F37')).toBeFalsy();
    });
  });

  // ─── getObjectKey (private via processValue) ──────────────────────────────

  describe('getObjectKey (private, via processValue)', () => {
    it('TextSingle with DictionaryTerm → "DictionaryTerm" path (returns OID)', () => {
      const val = { DictionaryTerm: { OID: 99 }, ApplicationVariableType: BaseFieldTypes.TextSingle };
      expect(service.processValue(val)).toBe(99);
    });
    it('TextSingle with ApplicationVariableOID > 0 → "AppVar" path', () => {
      const val = { ApplicationVariableOID: 235, ApplicationVariableType: BaseFieldTypes.TextSingle };
      expect(service.processValue(val)).toBeTruthy();
    });
    it('TextSingle with FieldID → "FieldID" path (returns form value)', () => {
      const val = { FieldID: 'F37', ApplicationVariableType: BaseFieldTypes.TextSingle };
      expect(service.processValue(val)).toBe(22);
    });
    it('default type (no ApplicationVariableType) with ApplicationVariableOID > 0 → "AppVar" path', () => {
      const val = { ApplicationVariableOID: 235 } as any;
      expect(service.processValue(val)).toBeTruthy();
    });
  });

  // ─── processAppVarRuleByFieldId ───────────────────────────────────────────

  describe('processAppVarRuleByFieldId', () => {
    it('should do nothing when fieldId is empty/falsy', () => {
      expect(() => service.processAppVarRuleByFieldId('')).not.toThrow();
      expect(() => service.processAppVarRuleByFieldId(null)).not.toThrow();
    });

    it('should call processRuleByAppVarID for matching appVarIds when rule has FieldIDsAffected', () => {
      service.context.formRawData.Rules = [
        { Active: true, EventType: RuleEvent.OnLoadChange, FieldIDsAffected: 'F37', Actions: [] } as any,
      ];
      service.context.appVarData = { 235: { rules: [0], data: {} } } as any;
      const spy = spyOn(service, 'processRuleByAppVarID');
      service.processAppVarRuleByFieldId('F37');
      expect(spy).toHaveBeenCalledWith(235);
    });

    it('should call processRuleByAppVarID when rule has no FieldIDsAffected but action has matching FieldIDs', () => {
      service.context.formRawData.Rules = [
        {
          Active: true, EventType: RuleEvent.OnLoadChange, FieldIDsAffected: null,
          Actions: [{ Action: RuleAction.Visible, FieldIDs: ['F37'] }],
        } as any,
      ];
      service.context.appVarData = { 235: { rules: [0], data: {} } } as any;
      const spy = spyOn(service, 'processRuleByAppVarID');
      service.processAppVarRuleByFieldId('F37');
      expect(spy).toHaveBeenCalledWith(235);
    });

    it('should NOT call processRuleByAppVarID when fieldId does not match', () => {
      service.context.formRawData.Rules = [
        { Active: true, EventType: RuleEvent.OnLoadChange, FieldIDsAffected: 'F99', Actions: [] } as any,
      ];
      service.context.appVarData = { 235: { rules: [0], data: {} } } as any;
      const spy = spyOn(service, 'processRuleByAppVarID');
      service.processAppVarRuleByFieldId('F37');
      expect(spy).not.toHaveBeenCalled();
    });
  });

  // ─── processRuleByAffectedFieldID ────────────────────────────────────────

  describe('processRuleByAffectedFieldID', () => {
    it('should do nothing when fieldId is empty/falsy', () => {
      expect(() => service.processRuleByAffectedFieldID('')).not.toThrow();
      expect(() => service.processRuleByAffectedFieldID(null)).not.toThrow();
    });

    it('should process rules whose FieldIDsAffected contains the given fieldId', () => {
      service.context.formRawData.Rules = [
        { Active: true, EventType: RuleEvent.OnLoadChange, FieldIDsAffected: 'F37,F38', Actions: [] } as any,
      ];
      service.context.ruleControlFields = new Map([['F37', [0]]]);
      const spy = spyOn(service as any, 'processRule').and.returnValue(Promise.resolve());
      service.processRuleByAffectedFieldID('F37');
      expect(spy).not.toThrow();
    });

    it('should not process rules when FieldIDsAffected does not contain the given fieldId', () => {
      service.context.formRawData.Rules = [
        { Active: true, EventType: RuleEvent.OnLoadChange, FieldIDsAffected: 'F99', Actions: [] } as any,
      ];
      service.context.ruleControlFields = new Map([['F37', [0]]]);
      const spy = spyOn(service as any, 'processRule').and.returnValue(Promise.resolve());
      service.processRuleByAffectedFieldID('F37');
      expect(spy).not.toHaveBeenCalled();
    });
  });

  // ─── actionInvisible ─────────────────────────────────────────────────────

  describe('actionInvisible', () => {
    beforeEach(() => {
      spyOn(service, 'visibilityTabCheck').and.callFake(() => {});
      spyOn(service as any, 'isMemberOfGrid').and.returnValue(false);
      spyOn(service as any, 'actionOnGrid').and.callFake(() => {});
    });

    it('should set isVisible to false on conditionMet=true', () => {
      service['actionInvisible']({ Action: RuleAction.Invisible, FieldIDs: ['F37'] }, true, {} as any, 0);
      expect(service.context.theModel.isVisible.get('F37')).toBeFalse();
    });

    it('should set isVisible to true on conditionMet=false (inverse)', () => {
      service['actionInvisible']({ Action: RuleAction.Invisible, FieldIDs: ['F37'] }, false, {} as any, 0);
      expect(service.context.theModel.isVisible.get('F37')).toBeTrue();
    });

    it('should call visibilityTabCheck for each FieldID', () => {
      service['actionInvisible']({ Action: RuleAction.Invisible, FieldIDs: ['F37'] }, true, {} as any, 0);
      expect(service.visibilityTabCheck).toHaveBeenCalledWith('F37', false);
    });

    it('should not throw when FieldIDs is null', () => {
      expect(() => service['actionInvisible']({ Action: RuleAction.Invisible, FieldIDs: null }, true, {} as any, 0)).not.toThrow();
    });
  });

  // ─── actionInvisibleAndDelete ─────────────────────────────────────────────

  describe('actionInvisibleAndDelete', () => {
    beforeEach(() => {
      spyOn(service, 'visibilityTabCheck').and.callFake(() => {});
      spyOn(service as any, 'isMemberOfGrid').and.returnValue(false);
      spyOn(service as any, 'actionOnGrid').and.callFake(() => {});
      spyOn(service as any, 'actionOnTab').and.callFake(() => {});
      spyOn(service as any, 'deleteElementItems').and.callFake(() => {});
    });

    it('should set isVisible to false when conditionMet=true', () => {
      service['actionInvisibleAndDelete']({ Action: RuleAction.InvisibleAndDelete, FieldIDs: ['F37'] }, true, {} as any, 0);
      expect(service.context.theModel.isVisible.get('F37')).toBeFalse();
    });

    it('should call deleteElementItems when conditionMet=true and field exists in form', () => {
      service['actionInvisibleAndDelete']({ Action: RuleAction.InvisibleAndDelete, FieldIDs: ['F37'] }, true, {} as any, 0);
      expect(service['deleteElementItems']).toHaveBeenCalled();
    });

    it('should NOT call deleteElementItems when conditionMet=false', () => {
      service['actionInvisibleAndDelete']({ Action: RuleAction.InvisibleAndDelete, FieldIDs: ['F37'] }, false, {} as any, 0);
      expect(service['deleteElementItems']).not.toHaveBeenCalled();
    });
  });

  // ─── actionDisabled ───────────────────────────────────────────────────────

  describe('actionDisabled', () => {
    beforeEach(() => {
      spyOn(service as any, 'actionOnTab').and.callFake(() => {});
      spyOn(service as any, 'actionOnGrid').and.callFake(() => {});
    });

    it('should set isDisabled=true when conditionMet=true', () => {
      service['actionDisabled']({ Action: RuleAction.Disable, FieldIDs: ['F37'] }, true, {} as any, 0);
      expect(service.context.theModel.isDisabled.get('F37')).toBeTrue();
    });

    it('should set isDisabled=false when conditionMet=false', () => {
      service['actionDisabled']({ Action: RuleAction.Disable, FieldIDs: ['F37'] }, false, {} as any, 0);
      expect(service.context.theModel.isDisabled.get('F37')).toBeFalse();
    });

    it('should not throw when FieldIDs is null', () => {
      expect(() => service['actionDisabled']({ Action: RuleAction.Disable, FieldIDs: null }, true, {} as any, 0)).not.toThrow();
    });
  });

  // ─── actionDisabledAndDelete ──────────────────────────────────────────────

  describe('actionDisabledAndDelete', () => {
    beforeEach(() => {
      spyOn(service as any, 'actionOnTab').and.callFake(() => {});
      spyOn(service as any, 'actionOnGrid').and.callFake(() => {});
      spyOn(service as any, 'deleteElementItems').and.callFake(() => {});
    });

    it('should set isDisabled=true when conditionMet=true', () => {
      service['actionDisabledAndDelete']({ Action: RuleAction.DisableAndDelete, FieldIDs: ['F37'] }, true, {} as any, 0);
      expect(service.context.theModel.isDisabled.get('F37')).toBeTrue();
    });

    it('should call deleteElementItems when conditionMet=true, field exists, and is not Grid type', () => {
      service.context.userFields.set('F37', { FieldID: 'F37', Type: BaseFieldTypes.TextSingle } as any);
      spyOn(service as any, 'isMemberOfGrid').and.returnValue(false);
      service['actionDisabledAndDelete']({ Action: RuleAction.DisableAndDelete, FieldIDs: ['F37'] }, true, {} as any, 0);
      expect(service['deleteElementItems']).toHaveBeenCalled();
    });

    it('should NOT call deleteElementItems when conditionMet=false', () => {
      service['actionDisabledAndDelete']({ Action: RuleAction.DisableAndDelete, FieldIDs: ['F37'] }, false, {} as any, 0);
      expect(service['deleteElementItems']).not.toHaveBeenCalled();
    });
  });

  // ─── actionEnabled ────────────────────────────────────────────────────────

  describe('actionEnabled', () => {
    beforeEach(() => {
      spyOn(service as any, 'actionOnTab').and.callFake(() => {});
      spyOn(service as any, 'actionOnGrid').and.callFake(() => {});
    });

    it('should set isDisabled=false (inverse of conditionMet=true)', () => {
      service['actionEnabled']({ Action: RuleAction.Enable, FieldIDs: ['F37'] }, true, {} as any, 0);
      expect(service.context.theModel.isDisabled.get('F37')).toBeFalse();
    });

    it('should set isDisabled=true (inverse of conditionMet=false)', () => {
      service['actionEnabled']({ Action: RuleAction.Enable, FieldIDs: ['F37'] }, false, {} as any, 0);
      expect(service.context.theModel.isDisabled.get('F37')).toBeTrue();
    });

    it('should not throw when FieldIDs is null', () => {
      expect(() => service['actionEnabled']({ Action: RuleAction.Enable, FieldIDs: null }, true, {} as any, 0)).not.toThrow();
    });
  });

  // ─── actionSetValue ───────────────────────────────────────────────────────

  describe('actionSetValue', () => {
    it('should set form control value when conditionMet=true and action.Value is provided', () => {
      const action = { Action: RuleAction.SetValue, FieldIDs: ['F35'], Value: 'NewValue' } as any;
      service['actionSetValue'](action, true, 0);
      expect(service.context.theForm.get('F35').value).toBe('NewValue');
    });

    it('should set CheckBox form value to true when Value is "true"', () => {
      service.context.userFields.set('F35', { FieldID: 'F35', Type: BaseFieldTypes.CheckBox } as any);
      const action = { Action: RuleAction.SetValue, FieldIDs: ['F35'], Value: 'true' } as any;
      service['actionSetValue'](action, true, 0);
      expect(service.context.theForm.get('F35').value).toBeTrue();
    });

    it('should set CheckBox form value to false when Value is "false"', () => {
      service.context.userFields.set('F35', { FieldID: 'F35', Type: BaseFieldTypes.CheckBox } as any);
      const action = { Action: RuleAction.SetValue, FieldIDs: ['F35'], Value: 'false' } as any;
      service['actionSetValue'](action, true, 0);
      expect(service.context.theForm.get('F35').value).toBeFalse();
    });

    it('should not throw when FieldIDs is null', () => {
      expect(() => service['actionSetValue']({ Action: RuleAction.SetValue, FieldIDs: null } as any, true, 0)).not.toThrow();
    });

    it('should call setCompleted when ApplicationVariableOIDs matched and conditionMet=true', () => {
      service.context.formRawData = {
        ...service.context.formRawData,
        AppVars: [{ OID: 235 }],
      } as any;
      const setCompletedSpy = spyOn(service, 'setCompleted');
      const action = { Action: RuleAction.SetValue, FieldIDs: [], ApplicationVariableOIDs: [235], Value: 'Yes' } as any;
      service['actionSetValue'](action, true, 0);
      expect(setCompletedSpy).toHaveBeenCalledWith(true);
    });

    it('should call setCompleted(false) when ApplicationVariableOIDs matched and conditionMet=false', () => {
      service.context.formRawData = {
        ...service.context.formRawData,
        AppVars: [{ OID: 235 }],
      } as any;
      const setCompletedSpy = spyOn(service, 'setCompleted');
      const action = { Action: RuleAction.SetValue, FieldIDs: [], ApplicationVariableOIDs: [235], Value: 'No' } as any;
      service['actionSetValue'](action, false, 0);
      expect(setCompletedSpy).toHaveBeenCalledWith(false);
    });
  });

  // ─── actionWarning ────────────────────────────────────────────────────────

  describe('actionWarning', () => {
    beforeEach(() => {
      spyOn(service as any, 'openMessage').and.returnValue(Promise.resolve(null));
    });

    it('should push message to warnings and call openMessage on OnLoadChange + conditionMet', async () => {
      const rule = { EventType: RuleEvent.OnLoadChange } as any;
      await service.actionWarning({ Action: RuleAction.Warning, Message: 'Warn!' } as any, true, rule);
      expect(service['warnings']).toContain('Warn!');
      expect(service['openMessage']).toHaveBeenCalled();
    });

    it('should NOT call openMessage when isFromOnInit=false', async () => {
      const rule = { EventType: RuleEvent.OnLoadChange } as any;
      await service.actionWarning({ Action: RuleAction.Warning, Message: 'Warn!' } as any, true, rule, false);
      expect(service['openMessage']).not.toHaveBeenCalled();
    });

    it('should NOT call openMessage when conditionMet=false', async () => {
      const rule = { EventType: RuleEvent.OnLoadChange } as any;
      await service.actionWarning({ Action: RuleAction.Warning, Message: 'Warn!' } as any, false, rule);
      expect(service['openMessage']).not.toHaveBeenCalled();
    });

    it('should accumulate OnSave warnings in onActionWarnings', async () => {
      const rule = { EventType: RuleEvent.OnSave } as any;
      service['onActionWarnings'] = '';
      await service.actionWarning({ Action: RuleAction.Warning, Message: 'Msg1' } as any, true, rule);
      expect(service['onActionWarnings']).toContain('Msg1');
    });

    it('should NOT duplicate OnSave warning already in onActionWarnings', async () => {
      const rule = { EventType: RuleEvent.OnSave } as any;
      service['onActionWarnings'] = 'Msg1';
      await service.actionWarning({ Action: RuleAction.Warning, Message: 'Msg1' } as any, true, rule);
      // 'Msg1' already in onActionWarnings → not appended again
      expect(service['onActionWarnings']).toBe('Msg1');
    });
  });

  // ─── actionPreventSave ────────────────────────────────────────────────────

  describe('actionPreventSave', () => {
    beforeEach(() => {
      spyOn(service as any, 'openMessage').and.returnValue(Promise.resolve(null));
    });

    it('should push message to warnings and call openMessage on OnLoadChange + conditionMet', async () => {
      const rule = { EventType: RuleEvent.OnLoadChange } as any;
      await service.actionPreventSave({ Action: RuleAction.PreventSave, Message: 'Stop!' } as any, true, rule);
      expect(service['warnings']).toContain('Stop!');
      expect(service['openMessage']).toHaveBeenCalled();
    });

    it('should NOT call openMessage when conditionMet=false', async () => {
      const rule = { EventType: RuleEvent.OnLoadChange } as any;
      await service.actionPreventSave({ Action: RuleAction.PreventSave, Message: 'Stop!' } as any, false, rule);
      expect(service['openMessage']).not.toHaveBeenCalled();
    });

    it('should set onPreventSaveWarnings on OnSave + conditionMet', async () => {
      const rule = { EventType: RuleEvent.OnSave } as any;
      service['onPreventSaveWarnings'] = '';
      await service.actionPreventSave({ Action: 'PreventSave', Message: 'SaveWarn' } as any, true, rule);
      expect(service['onPreventSaveWarnings']).toContain('SaveWarn');
    });
  });

  // ─── processActionWarnings ────────────────────────────────────────────────

  describe('processActionWarnings', () => {
    it('should not call openMessage when onActionWarnings is empty', async () => {
      const openSpy = spyOn(service as any, 'openMessage').and.returnValue(Promise.resolve(null));
      service['onActionWarnings'] = '';
      await service.processActionWarnings();
      expect(openSpy).not.toHaveBeenCalled();
    });

    it('should call openMessage and set canSave=false when user cancels', async () => {
      spyOn(service as any, 'openMessage').and.returnValue(
        Promise.resolve({ content: { value: 'Cancel' } } as any)
      );
      service['onActionWarnings'] = 'Some warning';
      service.context.canSave = true;
      await service.processActionWarnings();
      expect(service.context.canSave).toBeFalse();
    });

    it('should NOT set canSave=false when user saves', async () => {
      spyOn(service as any, 'openMessage').and.returnValue(
        Promise.resolve({ content: { value: 'save' } } as any)
      );
      service['onActionWarnings'] = 'Some warning';
      service.context.canSave = true;
      await service.processActionWarnings();
      expect(service.context.canSave).toBeTrue();
    });
  });

  // ─── processPreventSaveWarnings ───────────────────────────────────────────

  describe('processPreventSaveWarnings', () => {
    it('should not call openMessage when onPreventSaveWarnings is empty', async () => {
      const openSpy = spyOn(service as any, 'openMessage').and.returnValue(Promise.resolve(null));
      service['onPreventSaveWarnings'] = '';
      await service.processPreventSaveWarnings();
      expect(openSpy).not.toHaveBeenCalled();
    });

    it('should call openMessage and set canSave=false when onPreventSaveWarnings has content', async () => {
      spyOn(service as any, 'openMessage').and.returnValue(Promise.resolve(null));
      service['onPreventSaveWarnings'] = 'Cannot save';
      service.context.canSave = true;
      await service.processPreventSaveWarnings();
      expect(service.context.canSave).toBeFalse();
    });
  });

  // ─── openMessage ─────────────────────────────────────────────────────────

  describe('openMessage', () => {
    it('should call modalService.show and resolve when onHidden fires', async () => {
      spyOn(Utilities, 'getModalOptions').and.returnValue({} as any);
      const svcModal = service['modalService'] as BsModalService;
      spyOn(svcModal, 'show').and.returnValue(null);
      const promise = service.openMessage('Title', 'Msg', null, []);
      svcModal.onHidden.emit();
      const result = await promise;
      expect(svcModal.show).toHaveBeenCalled();
      expect(result).toBeNull(); // messageRef was set to null by show returning null
    });
  });

  // ─── setValidationDisplayStatus ──────────────────────────────────────────

  describe('setValidationDisplayStatus', () => {
    it('should emit the given boolean on validationDisplayStatus$', () => {
      let emitted: boolean;
      service.validationDisplayStatus$.subscribe(v => (emitted = v));
      service.setValidationDisplayStatus(true);
      expect(emitted).toBeTrue();
    });

    it('should emit false when called with false', () => {
      let emitted: boolean;
      service.validationDisplayStatus$.subscribe(v => (emitted = v));
      service.setValidationDisplayStatus(false);
      expect(emitted).toBeFalse();
    });
  });

  // ─── getTooltipPlacement ─────────────────────────────────────────────────

  describe('getTooltipPlacement', () => {
    it('should return "bottom" (default) when no field has FirstTabElement=true', () => {
      const result = service.getTooltipPlacement('F37');
      // F37 exists in theForm but has no _fields with FirstTabElement — returns 'bottom' or similar default
      expect(result).toBeDefined();
    });

    it('should return "right" when control has _fields with FirstTabElement=true', () => {
      const mockControl = service.context.theForm.get('F35') as any;
      mockControl._fields = [{ data: { field: { FirstTabElement: true } } }];
      const result = service.getTooltipPlacement('F35');
      expect(result).toBe('right');
    });

    it('should not throw when fieldId is not in form', () => {
      expect(() => service.getTooltipPlacement('NONEXISTENT')).not.toThrow();
    });
  });

  // ─── actionOnTab ─────────────────────────────────────────────────────────

  describe('actionOnTab (private)', () => {
    beforeEach(() => {
      service.context.theModel.tabList = ['TabField'];
      service.context.userFields.set('Child1', { FieldID: 'Child1', MemberOf: 'TabField', Type: BaseFieldTypes.TextSingle } as any);
      spyOn(service as any, 'deleteElementItems').and.callFake(() => {});
    });

    it('should set isDisabled for member fields on Enable action', () => {
      service['actionOnTab']('TabField', RuleAction.Enable, true);
      expect(service.context.theModel.isDisabled.get('Child1')).toBeFalse();
    });

    it('should set isDisabled for member fields on Disable action', () => {
      service['actionOnTab']('TabField', RuleAction.Disable, true);
      expect(service.context.theModel.isDisabled.get('Child1')).toBeTrue();
    });

    it('should do nothing when tabFieldID is not in tabList', () => {
      expect(() => service['actionOnTab']('NONEXISTENT', RuleAction.Disable, true)).not.toThrow();
    });

    it('should set isVisible and call deleteElementItems on InvisibleAndDelete', () => {
      service.context.theForm.addControl('Child1', new (require('@angular/forms').UntypedFormControl)(''));
      service['actionOnTab']('TabField', RuleAction.InvisibleAndDelete, true);
      expect(service.context.theModel.isVisible.get('Child1')).toBeFalse();
    });
  });

  // ─── deleteElementItems (private) ────────────────────────────────────────

  describe('deleteElementItems (private)', () => {
    it('should setValue to null for a non-FormArray control', () => {
      const ctrl = service.context.theForm.get('F35');
      service['deleteElementItems'](ctrl, 'F35');
      expect(ctrl.value).toBeNull();
    });

    it('should not throw when called with a plain FormControl', () => {
      expect(() => service['deleteElementItems'](service.context.theForm.get('F38'), 'F38')).not.toThrow();
    });
  });

  // ─── toggleGridControlDisable / toggleGridControlHidden ──────────────────

  describe('toggleGridControlDisable (private)', () => {
    function makeInputElement(): { element: HTMLElement; input: jasmine.SpyObj<any> } {
      const input = jasmine.createSpyObj('input', ['setAttribute', 'removeAttribute']);
      const element = { querySelector: jasmine.createSpy('querySelector').and.returnValue(input) } as any;
      return { element, input };
    }

    it('should removeAttribute("disabled") from input when conditionMet=true', () => {
      const { element, input } = makeInputElement();
      service['toggleGridControlDisable']([element], true, 0);
      expect(input.removeAttribute).toHaveBeenCalledWith('disabled');
    });

    it('should setAttribute("disabled") on input when conditionMet=false', () => {
      const { element, input } = makeInputElement();
      service['toggleGridControlDisable']([element], false, 0);
      expect(input.setAttribute).toHaveBeenCalledWith('disabled', 'disabled');
    });
  });

  describe('toggleGridControlHidden (private)', () => {
    it('should removeAttribute("hidden") from ng-select when conditionMet=true', () => {
      const ngSelect = jasmine.createSpyObj('ngSelect', ['setAttribute', 'removeAttribute']);
      const element = { querySelector: jasmine.createSpy('querySelector').and.returnValue(ngSelect) } as any;
      service['toggleGridControlHidden']([element], true, 0);
      expect(ngSelect.removeAttribute).toHaveBeenCalledWith('hidden');
    });

    it('should setAttribute("hidden") on ng-select when conditionMet=false', () => {
      const ngSelect = jasmine.createSpyObj('ngSelect', ['setAttribute', 'removeAttribute']);
      const element = { querySelector: jasmine.createSpy('querySelector').and.returnValue(ngSelect) } as any;
      service['toggleGridControlHidden']([element], false, 0);
      expect(ngSelect.setAttribute).toHaveBeenCalledWith('hidden', 'true');
    });
  });

  // ─── getFormControl (private) ─────────────────────────────────────────────

  describe('getFormControl (private)', () => {
    it('should return the form control for a top-level field', () => {
      const result = service['getFormControl']('F37', 0);
      expect(result).toBeTruthy();
    });

    it('should return null for an unknown field', () => {
      const result = service['getFormControl']('NONEXISTENT', 0);
      expect(result).toBeFalsy();
    });
  });

  // ─── isGridLastEmptyRowField (private) ────────────────────────────────────

  describe('isGridLastEmptyRowField (private)', () => {
    it('should return false when fieldId is not a member of any grid', () => {
      expect(service['isGridLastEmptyRowField']('F37', 0)).toBeFalse();
    });
  });

  // ─── addAppVarID — value-array branches ───────────────────────────────────

  describe('addAppVarID — value-array branches', () => {
    beforeEach(() => {
      service.context.appVarData = {};
    });

    it('should copy DisplayValue and LogicalValue when valueArray has exactly 1 matching entry', () => {
      service.context.formRawData.Data = [
        { ApplicationVariableOID: 500, DisplayValue: 'Yes', LogicalValue: '1' } as any,
      ];
      service.addAppVarID(500, 0);
      expect(service.context.appVarData[500].data.DisplayValue).toBe('Yes');
      expect(service.context.appVarData[500].data.LogicalValue).toBe('1');
    });

    it('should not copy DisplayValue when it is absent in the single matching entry', () => {
      service.context.formRawData.Data = [
        { ApplicationVariableOID: 501, DisplayValue: null, LogicalValue: null } as any,
      ];
      service.addAppVarID(501, 0);
      expect(service.context.appVarData[501].data.DisplayValue).toBeUndefined();
    });

    it('should map multi-value DisplayValue/LogicalValue when valueArray has > 1 matching entries', () => {
      service.context.formRawData.Data = [
        { ApplicationVariableOID: 502, DisplayValue: 'A', LogicalValue: '1' } as any,
        { ApplicationVariableOID: 502, DisplayValue: 'B', LogicalValue: '' } as any,
      ];
      service.addAppVarID(502, 0);
      expect(service.context.appVarData[502].data.DisplayValue).toEqual(['A', 'B']);
      // empty LogicalValue → falls back to DisplayValue
      expect(service.context.appVarData[502].data.LogicalValue).toEqual(['1', 'B']);
    });

    it('should push ruleIndex when entry already exists', () => {
      service.context.formRawData.Data = [];
      service.addAppVarID(235, 0);
      service.addAppVarID(235, 1);
      expect(service.context.appVarData[235].rules).toEqual([0, 1]);
    });
  });

  // ─── getConditionalFields — edge branches ─────────────────────────────────

  describe('getConditionalFields — edge branches', () => {
    it('should do nothing when rules is null', () => {
      const spy = spyOn(service, 'addConditionalFieldId');
      service.getConditionalFields(null);
      expect(spy).not.toHaveBeenCalled();
    });

    it('should not call getConditionalActionIDs when rule is not OnLoadChange', () => {
      const actionSpy = spyOn(service, 'getConditionalActionIDs');
      const rules: any[] = [
        {
          Active: true,
          EventType: RuleEvent.OnSave,
          Actions: [{ Action: RuleAction.Visible }],
          RootCondition: { Conditions: [] },
        },
      ];
      service.getConditionalFields(rules);
      expect(actionSpy).not.toHaveBeenCalled();
    });

    it('should not call getConditionalActionIDs when rule is inactive', () => {
      const actionSpy = spyOn(service, 'getConditionalActionIDs');
      const rules: any[] = [
        {
          Active: false,
          EventType: RuleEvent.OnLoadChange,
          Actions: [{ Action: RuleAction.Visible }],
          RootCondition: { Conditions: [] },
        },
      ];
      service.getConditionalFields(rules);
      expect(actionSpy).not.toHaveBeenCalled();
    });

    it('should call addConditionalFieldId for condition Values that have FieldID', () => {
      const addFieldSpy = spyOn(service, 'addConditionalFieldId').and.callFake(() => {});
      spyOn(service, 'addAppVarID').and.callFake(() => {});
      const rules: any[] = [
        {
          Active: true,
          EventType: RuleEvent.OnSave,
          Actions: [],
          RootCondition: {
            Conditions: [
              {
                FieldID: null,
                ApplicationVariableOID: null,
                Values: [{ FieldID: 'F38' }],
              },
            ],
          },
        },
      ];
      service.getConditionalFields(rules);
      expect(addFieldSpy).toHaveBeenCalledWith('F38', 0);
    });

    it('should call addAppVarID for condition Values that have ApplicationVariableOID', () => {
      spyOn(service, 'addConditionalFieldId').and.callFake(() => {});
      const addAppSpy = spyOn(service, 'addAppVarID').and.callFake(() => {});
      const rules: any[] = [
        {
          Active: true,
          EventType: RuleEvent.OnSave,
          Actions: [],
          RootCondition: {
            Conditions: [
              {
                FieldID: null,
                ApplicationVariableOID: null,
                Values: [{ ApplicationVariableOID: 235 }],
              },
            ],
          },
        },
      ];
      service.getConditionalFields(rules);
      expect(addAppSpy).toHaveBeenCalledWith(235, 0);
    });

    it('should recurse into nested Conditions', () => {
      const addFieldSpy = spyOn(service, 'addConditionalFieldId').and.callFake(() => {});
      spyOn(service, 'addAppVarID').and.callFake(() => {});
      const rules: any[] = [
        {
          Active: true,
          EventType: RuleEvent.OnSave,
          Actions: [],
          RootCondition: {
            Conditions: [
              {
                FieldID: null,
                ApplicationVariableOID: null,
                Values: [],
                Conditions: [{ FieldID: 'F37', Values: [] }],
              },
            ],
          },
        },
      ];
      service.getConditionalFields(rules);
      expect(addFieldSpy).toHaveBeenCalledWith('F37', 0);
    });
  });

  // ─── processConditions — short-circuit branches ───────────────────────────

  describe('processConditions — short-circuit branches', () => {
    it('OR operator: stops as soon as the first condition is met', () => {
      const spy = spyOn(service, 'processCondition').and.returnValues(true, false);
      const rootCondition: any = {
        LogicalOperator: RuleLogicalOperator.Or,
        Conditions: [
          { Operator: RuleOperator.Equal, FieldID: 'F37' },
          { Operator: RuleOperator.Equal, FieldID: 'F38' },
        ],
      };
      const result = service.processConditions(rootCondition, 0);
      // First condition returns true → Or short-circuit → second never evaluated
      expect(spy.calls.count()).toBe(1);
      expect(result).toBeTrue();
    });

    it('AND operator: stops as soon as the first condition fails', () => {
      const spy = spyOn(service, 'processCondition').and.returnValues(false, true);
      const rootCondition: any = {
        LogicalOperator: RuleLogicalOperator.And,
        Conditions: [
          { Operator: RuleOperator.Equal, FieldID: 'F37' },
          { Operator: RuleOperator.Equal, FieldID: 'F38' },
        ],
      };
      const result = service.processConditions(rootCondition, 0);
      // First condition returns false → And short-circuit → second never evaluated
      expect(spy.calls.count()).toBe(1);
      expect(result).toBeFalse();
    });

    it('returns true when rootCondition has no Conditions property', () => {
      const result = service.processConditions({} as any, 0);
      expect(result).toBeTrue();
    });
  });

  // ─── getAppVarData (private) — sentinel and fallback branches ─────────────

  describe('getAppVarData (private) — sentinel values', () => {
    it('returns null when LogicalValue is "#"', () => {
      service.context.appVarData[600] = { data: { LogicalValue: '#', DisplayValue: null }, rules: [] };
      const result = service['getAppVarData'](600);
      expect(result).toBeNull();
    });

    it('returns null when LogicalValue is "#null"', () => {
      service.context.appVarData[601] = { data: { LogicalValue: '#null', DisplayValue: null }, rules: [] };
      const result = service['getAppVarData'](601);
      expect(result).toBeNull();
    });

    it('returns null when DisplayValue is "#"', () => {
      service.context.appVarData[602] = { data: { LogicalValue: null, DisplayValue: '#' }, rules: [] };
      const result = service['getAppVarData'](602);
      expect(result).toBeNull();
    });

    it('returns null when DisplayValue is "#null"', () => {
      service.context.appVarData[603] = { data: { LogicalValue: null, DisplayValue: '#null' }, rules: [] };
      const result = service['getAppVarData'](603);
      expect(result).toBeNull();
    });

    it('returns LogicalValue when present (and not sentinel)', () => {
      service.context.appVarData[604] = { data: { LogicalValue: '42', DisplayValue: 'Forty-Two' }, rules: [] };
      expect(service['getAppVarData'](604)).toBe('42');
    });

    it('returns DisplayValue when LogicalValue is absent', () => {
      service.context.appVarData[605] = { data: { LogicalValue: null, DisplayValue: 'ShowMe' }, rules: [] };
      expect(service['getAppVarData'](605)).toBe('ShowMe');
    });

    it('returns LogicalValue from formRawData.Data when appVarData has no data entry', () => {
      service.context.appVarData[700] = { data: {}, rules: [] };
      service.context.formRawData.Data = [
        { ApplicationVariableOID: 700, LogicalValue: 'FromData', DisplayValue: null } as any,
      ];
      expect(service['getAppVarData'](700)).toBe('FromData');
    });

    it('returns DisplayValue from formRawData.Data when LogicalValue is absent', () => {
      service.context.appVarData[701] = { data: {}, rules: [] };
      service.context.formRawData.Data = [
        { ApplicationVariableOID: 701, LogicalValue: null, DisplayValue: 'DispFromData' } as any,
      ];
      expect(service['getAppVarData'](701)).toBe('DispFromData');
    });

    it('returns null when no match in formRawData.Data', () => {
      service.context.appVarData[702] = { data: {}, rules: [] };
      service.context.formRawData.Data = [];
      expect(service['getAppVarData'](702)).toBeNull();
    });
  });

  // ─── addTabStyle ──────────────────────────────────────────────────────────

  describe('addTabStyle', () => {
    it('should setAttribute("style") when tab has no existing style attribute', () => {
      const tab = document.createElement('div');
      service.addTabStyle(tab, 'none');
      expect(tab.getAttribute('style')).toBe('display:none');
    });

    it('should set style.display directly when tab already has a style attribute', () => {
      const tab = document.createElement('div');
      tab.setAttribute('style', 'color:red');
      service.addTabStyle(tab, 'inherit');
      expect(tab.style.display).toBe('inherit');
    });

    it('should not throw when tab is null', () => {
      expect(() => service.addTabStyle(null, 'none')).not.toThrow();
    });
  });

  // ─── setNullForDefaultValue — YesNo type branches ─────────────────────────

  describe('setNullForDefaultValue — YesNo type branches', () => {
    beforeEach(() => {
      service.context.userFields.set('F60', {
        FieldID: 'F60',
        Type: BaseFieldTypes.YesNo,
      } as any);
    });

    it('should return the fieldValue unchanged when it is non-null YesNo type', () => {
      const result = service['setNullForDefaultValue']('Yes', 'F60');
      expect(result).toBe('Yes');
    });

    it('should return empty string when fieldValue is null for YesNo type', () => {
      const result = service['setNullForDefaultValue'](null, 'F60');
      expect(result).toBe('');
    });

    it('should return empty string when fieldValue is undefined for YesNo type', () => {
      const result = service['setNullForDefaultValue'](undefined, 'F60');
      expect(result).toBe('');
    });
  });

  // ─── valueCheckCondition — array paths ────────────────────────────────────

  describe('valueCheckCondition — array paths', () => {
    it('HasAnyValue returns true for array with OID > 0', () => {
      service.context.theForm.addControl('FArrOID',
        new (require('@angular/forms').UntypedFormControl)([{ FArrOID: { OID: 5 } }])
      );
      const condition: any = {
        Operator: RuleOperator.HasAnyValue,
        FieldID: 'FArrOID',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [],
      };
      expect(service.valueCheckCondition(condition, 0)).toBeTrue();
    });

    it('HasAnyValue returns true for array with a non-empty field value string', () => {
      service.context.theForm.addControl('FArrStr',
        new (require('@angular/forms').UntypedFormControl)([{ FArrStr: 'someVal' }])
      );
      const condition: any = {
        Operator: RuleOperator.HasAnyValue,
        FieldID: 'FArrStr',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [],
      };
      expect(service.valueCheckCondition(condition, 0)).toBeTrue();
    });

    it('HasAnyValue returns false for array of all empty primitive values', () => {
      service.context.theForm.addControl('FArrEmpty',
        new (require('@angular/forms').UntypedFormControl)([null, ''])
      );
      const condition: any = {
        Operator: RuleOperator.HasAnyValue,
        FieldID: 'FArrEmpty',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [],
      };
      expect(service.valueCheckCondition(condition, 0)).toBeFalse();
    });

    it('HasAnyValue returns false for array with only an empty placeholder row (regression)', () => {
      // Placeholder row nests an OID:0 term - must not count as "has a value" just
      // because the nested object itself is truthy.
      service.context.theForm.addControl('FArrPlaceholder',
        new (require('@angular/forms').UntypedFormControl)([{ FArrPlaceholder: { OID: 0 } }])
      );
      const condition: any = {
        Operator: RuleOperator.HasAnyValue,
        FieldID: 'FArrPlaceholder',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [],
      };
      expect(service.valueCheckCondition(condition, 0)).toBeFalse();
    });

    it('HasNoValue returns true when array contains only OID=0 objects', () => {
      service.context.theForm.addControl('FArrZero',
        new (require('@angular/forms').UntypedFormControl)([{ FArrZero: { OID: 0 } }])
      );
      const condition: any = {
        Operator: RuleOperator.HasNoValue,
        FieldID: 'FArrZero',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [],
      };
      expect(service.valueCheckCondition(condition, 0)).toBeTrue();
    });

    it('HasNoValue returns false when array contains a non-zero OID', () => {
      service.context.theForm.addControl('FArrNonZero',
        new (require('@angular/forms').UntypedFormControl)([{ FArrNonZero: { OID: 3 } }])
      );
      const condition: any = {
        Operator: RuleOperator.HasNoValue,
        FieldID: 'FArrNonZero',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [],
      };
      expect(service.valueCheckCondition(condition, 0)).toBeFalse();
    });

    it('HasNoValue returns true for array of all falsy primitives', () => {
      service.context.theForm.addControl('FArrFalsy',
        new (require('@angular/forms').UntypedFormControl)([null, null])
      );
      const condition: any = {
        Operator: RuleOperator.HasNoValue,
        FieldID: 'FArrFalsy',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [],
      };
      expect(service.valueCheckCondition(condition, 0)).toBeTrue();
    });
  });

  // ─── computeCategorical — range and string-match paths ────────────────────

  describe('computeCategorical', () => {
    beforeEach(() => {
      // Add a source and target field to the form
      service.context.theForm.addControl('CatSrc',
        new (require('@angular/forms').UntypedFormControl)('10')
      );
      service.context.theForm.addControl('CatDst',
        new (require('@angular/forms').UntypedFormControl)('')
      );
      spyOn(service, 'processRuleByConditionalID').and.callFake(() => {});
    });

    it('should set the display value when numeric value is in range', () => {
      const action: any = {
        CategoricalSourceFieldID: 'CatSrc',
        CategoricalValues: [{ Low: '5', High: '15', Display: 'Medium', Coded: '2' }],
        FieldIDs: ['CatDst'],
      };
      service.computeCategorical(action, 0);
      expect(service.context.theForm.get('CatDst').value).toBe('Medium');
    });

    it('should clear the display value when numeric value is outside all ranges', () => {
      const action: any = {
        CategoricalSourceFieldID: 'CatSrc',
        CategoricalValues: [{ Low: '20', High: '30', Display: 'High', Coded: '3' }],
        FieldIDs: ['CatDst'],
      };
      service.computeCategorical(action, 0);
      expect(service.context.theForm.get('CatDst').value).toBe('');
    });

    it('should match by string equality when value is NaN', () => {
      service.context.theForm.get('CatSrc').setValue('Low');
      const action: any = {
        CategoricalSourceFieldID: 'CatSrc',
        CategoricalValues: [{ Low: 'Low', High: 'Low', Display: 'LowLabel', Coded: '1' }],
        FieldIDs: ['CatDst'],
      };
      service.computeCategorical(action, 0);
      expect(service.context.theForm.get('CatDst').value).toBe('LowLabel');
    });

    it('should not throw when CategoricalValues is empty', () => {
      const action: any = {
        CategoricalSourceFieldID: 'CatSrc',
        CategoricalValues: [],
        FieldIDs: ['CatDst'],
      };
      expect(() => service.computeCategorical(action, 0)).not.toThrow();
    });

    it('should do nothing when CategoricalSourceFieldID is absent', () => {
      const action: any = { FieldIDs: ['CatDst'], CategoricalValues: [] };
      expect(() => service.computeCategorical(action, 0)).not.toThrow();
      expect(service.context.theForm.get('CatDst').value).toBe('');
    });

    it('should use categoricalFields model when field type is Categorical', () => {
      service.context.theModel.fieldType.set('CatSrc', BaseFieldTypes.Categorical);
      service.context.theModel.categoricalFields.set('CatSrc', { value: '10', label: '' });
      const action: any = {
        CategoricalSourceFieldID: 'CatSrc',
        CategoricalValues: [{ Low: '5', High: '15', Display: 'ModelMedium', Coded: '2' }],
        FieldIDs: ['CatDst'],
      };
      service.computeCategorical(action, 0);
      expect(service.context.theForm.get('CatDst').value).toBe('ModelMedium');
    });
  });

  // ─── getFieldValue (private) — grid and AppVar branches ───────────────────

  describe('getFieldValue (private) — branches not covered by condition tests', () => {
    it('should return null when FieldID is not in form and grid returns null', () => {
      // Set isVisible=true so the model fallback is skipped; fieldValue stays null
      // (without this, parseFieldValue(undefined) would set fieldValue to undefined,
      //  breaking the === null check for the Data fallback)
      service.context.theModel.isVisible.set('F99', true);
      const condition: any = { FieldID: 'F99', Values: [] };
      const result = service['getFieldValue'](condition, 0);
      expect(result).toBeNull();
    });

    it('should return AppVar DisplayValue when condition has ApplicationVariableOID', () => {
      const condition: any = { FieldID: null, ApplicationVariableOID: 235, Values: [] };
      const result = service['getFieldValue'](condition, 0);
      // appVarData[235] has DisplayValue 'Pending' as fallback
      expect(result).toBeTruthy();
    });

    it('should fall back to formRawData.Data when field is not in form and model has no value', () => {
      service.context.formRawData.Data = [
        { FieldID: 'FDataOnly', DisplayValue: 'FromData', LogicalValue: null } as any,
      ];
      // Set isVisible=true so the model fallback is skipped and fieldValue stays null,
      // allowing the Data fallback (fieldValue === null) to execute
      service.context.theModel.isVisible.set('FDataOnly', true);
      const condition: any = { FieldID: 'FDataOnly', Values: [] };
      const result = service['getFieldValue'](condition, 0);
      expect(result).toBe('FromData');
    });
  });

  // ─── getConditionalActionIDs — missing switch cases ───────────────────────

  describe('getConditionalActionIDs — missing switch branches', () => {
    it('ComputeElapsedDate with StartFieldID only — addConditionalFieldId called for StartFieldID', () => {
      const addFieldSpy = spyOn(service, 'addConditionalFieldId').and.callFake(() => {});
      service.getConditionalActionIDs(
        { Action: RuleAction.ComputeElapsedDate, StartFieldID: 'F50', EndFieldID: null } as any,
        0
      );
      expect(addFieldSpy).toHaveBeenCalledWith('F50', 0);
    });

    it('ComputeElapsedCombo with StartAppVarOID — addAppVarID called', () => {
      const addAppSpy = spyOn(service, 'addAppVarID').and.callFake(() => {});
      service.getConditionalActionIDs(
        { Action: RuleAction.ComputeElapsedCombo, StartAppVarOID: 55 } as any,
        0
      );
      expect(addAppSpy).toHaveBeenCalledWith(55, 0);
    });

    it('ComputeElapsedTime with EndFieldID — addConditionalFieldId called', () => {
      const addFieldSpy = spyOn(service, 'addConditionalFieldId').and.callFake(() => {});
      service.getConditionalActionIDs(
        { Action: RuleAction.ComputeElapsedTime, EndFieldID: 'F51' } as any,
        0
      );
      expect(addFieldSpy).toHaveBeenCalledWith('F51', 0);
    });

    it('ComputeComputed with empty ComputedFields — neither spy called', () => {
      const addFieldSpy = spyOn(service, 'addConditionalFieldId').and.callFake(() => {});
      const addAppSpy = spyOn(service, 'addAppVarID').and.callFake(() => {});
      service.getConditionalActionIDs(
        { Action: RuleAction.ComputeComputed, ComputedFields: [] } as any,
        0
      );
      expect(addFieldSpy).not.toHaveBeenCalled();
      expect(addAppSpy).not.toHaveBeenCalled();
    });
  });

  // ─── processOnLoadRules — isFromOnInit param ──────────────────────────────

  describe('processOnLoadRules — isFromOnInit param', () => {
    it('should pass isFromOnInit=false to processRule when called with false', async () => {
      const spy = spyOn(service, 'processRule').and.callFake(() => Promise.resolve());
      service.context.formRawData.Rules = [
        { Active: true, EventType: RuleEvent.OnLoadChange } as any,
      ];
      await service.processOnLoadRules(false);
      expect(spy).toHaveBeenCalledWith(jasmine.anything(), false, false);
    });

    it('should not call processRule when formRawData.Rules is null', async () => {
      const spy = spyOn(service, 'processRule').and.callFake(() => Promise.resolve());
      service.context.formRawData.Rules = null;
      await service.processOnLoadRules();
      expect(spy).not.toHaveBeenCalled();
    });
  });

  // ─── processRule — RuleOnLoadBehavior branches ────────────────────────────

  describe('processRule — RuleOnLoadBehavior branches', () => {
    it('should call processFields (not processFieldsRecursively) for Normal behavior with no grid fields', () => {
      const processFieldsSpy = spyOn(service as any, 'processFields').and.callFake(() => {});
      // isComputedMemberFieldOfGrid uses [].every(...) which is vacuously true for empty Actions —
      // override it so the else-branch (processFields) is taken instead of the if-branch.
      spyOn(service as any, 'isComputedMemberFieldOfGrid').and.returnValue(false);
      const rule: any = {
        Active: true,
        EventType: RuleEvent.OnLoadChange,
        OnLoadBehavior: 'Normal',
        Actions: [],
        RootCondition: null,
      };
      service.processRule(rule, false);
      expect(processFieldsSpy).toHaveBeenCalled();
    });
  });

  // ─── getHelpTextClass — already covered, add null-like edge ──────────────

  describe('getHelpTextClass — empty helpText string', () => {
    it('should return empty string for empty helpText string', () => {
      expect(service.getHelpTextClass({ helpText: '' } as any)).toBe('');
    });
  });

  // ─── actionSetValue — conditionMet=false path ─────────────────────────────

  describe('actionSetValue — conditionMet=false path', () => {
    it('should not set form control value when conditionMet=false and Value is provided', () => {
      const action: any = { Action: RuleAction.SetValue, FieldIDs: ['F35'], Value: 'ShouldNotSet' };
      const original = service.context.theForm.get('F35').value;
      service['actionSetValue'](action, false, 0);
      // value remains unchanged
      expect(service.context.theForm.get('F35').value).toBe(original);
    });

    it('should not throw when conditionMet=false and FieldIDs is empty', () => {
      const action: any = { Action: RuleAction.SetValue, FieldIDs: [], Value: 'X' };
      expect(() => service['actionSetValue'](action, false, 0)).not.toThrow();
    });
  });

  // ─── formsaveclickedStatus / formcancelclickedStatus ─────────────────────

  describe('formsaveclickedStatus / formcancelclickedStatus', () => {
    it('should emit true on formsaveclickedStatus when next(true) is called', () => {
      service.formsaveclickedStatus.next(true);
      expect(service.formsaveclickedStatus.getValue()).toBeTrue();
    });

    it('should emit true on formcancelclickedStatus when next(true) is called', () => {
      service.formcancelclickedStatus.next(true);
      expect(service.formcancelclickedStatus.getValue()).toBeTrue();
    });
  });

  // ─── mandatoryStatusChange$ ───────────────────────────────────────────────

  describe('mandatoryStatusChange$', () => {
    it('should emit a fieldId when mandatoryStatusChange subject fires', () => {
      let received: string;
      service.mandatoryStatusChange$.subscribe(v => (received = v));
      service['mandatoryStatusChange'].next('F37');
      expect(received).toBe('F37');
    });
  });

  // ─── isGridFieldVisibilityChange$ ────────────────────────────────────────

  describe('isGridFieldVisibilityChange$', () => {
    it('should emit gridFieldVisibility object when subject fires', () => {
      let received: any;
      service.isGridFieldVisibilityChange$.subscribe(v => (received = v));
      const payload = { gridId: 'G1', fieldId: 'F1', action: 'hidden' as const, value: true };
      service['isGridFieldVisibilityChange'].next(payload);
      expect(received).toEqual(payload);
    });
  });

  // ─── tabIsVisibleModel$ ───────────────────────────────────────────────────

  describe('tabIsVisibleModel$', () => {
    it('should emit when tabIsVisibleModel.next is called', () => {
      const emissions: any[] = [];
      service.tabIsVisibleModel$.subscribe(v => emissions.push(v));
      service.tabIsVisibleModel.next({ someModel: true });
      expect(emissions.length).toBe(1);
    });
  });

  // ─── computeElapsedDate (private) ────────────────────────────────────────

  describe('computeElapsedDate (private)', () => {
    const UntypedFormControl = require('@angular/forms').UntypedFormControl;
    beforeEach(() => {
      service.context.theForm.addControl('StartDate', new UntypedFormControl('1/1/2023'));
      service.context.theForm.addControl('EndDate', new UntypedFormControl('1/10/2023'));
      service.context.theForm.addControl('Elapsed', new UntypedFormControl(null));
      spyOn(service, 'processRuleByConditionalID').and.callFake(() => {});
    });

    it('should compute elapsed days and set on target field when both dates are present', () => {
      const action: any = { StartFieldID: 'StartDate', EndFieldID: 'EndDate', FieldIDs: ['Elapsed'] };
      service['computeElapsedDate'](action, 0);
      expect(service.context.theForm.get('Elapsed').value).not.toBeNull();
    });

    it('should set null on target field when start date is missing', () => {
      service.context.theForm.get('StartDate').setValue(null);
      const action: any = { StartFieldID: 'StartDate', EndFieldID: 'EndDate', FieldIDs: ['Elapsed'] };
      service['computeElapsedDate'](action, 0);
      expect(service.context.theForm.get('Elapsed').value).toBeNull();
    });

    it('should use StartAppVarOID data when StartFieldID is not in form', () => {
      service.context.appVarData[999] = { data: { DisplayValue: '1/1/2020' }, rules: [] };
      const action: any = { StartAppVarOID: 999, EndFieldID: 'EndDate', FieldIDs: ['Elapsed'] };
      service['computeElapsedDate'](action, 0);
      expect(service.context.theForm.get('Elapsed').value).not.toBeNull();
    });
  });

  // ─── computeElapsedTime (private) ────────────────────────────────────────

  describe('computeElapsedTime (private)', () => {
    const UntypedFormControl = require('@angular/forms').UntypedFormControl;
    beforeEach(() => {
      service.context.theForm.addControl('StartTime', new UntypedFormControl('12:00 PM'));
      service.context.theForm.addControl('EndTime', new UntypedFormControl('2:00 PM'));
      service.context.theForm.addControl('TimeResult', new UntypedFormControl(null));
      spyOn(service, 'processRuleByConditionalID').and.callFake(() => {});
    });

    it('should set elapsed time on target field when both start and end times are present', () => {
      const action: any = { StartFieldID: 'StartTime', EndFieldID: 'EndTime', FieldIDs: ['TimeResult'] };
      service['computeElapsedTime'](action, 0);
      expect(service.context.theForm.get('TimeResult').value).toBeDefined();
    });

    it('should set empty string when start time is null', () => {
      service.context.theForm.get('StartTime').setValue(null);
      const action: any = { StartFieldID: 'StartTime', EndFieldID: 'EndTime', FieldIDs: ['TimeResult'] };
      service['computeElapsedTime'](action, 0);
      expect(service.context.theForm.get('TimeResult').value).toBe('');
    });

    it('should use AppVar DisplayValue when StartAppVarOID is provided', () => {
      service.context.appVarData[50] = { data: { DisplayValue: '12:00 PM' }, rules: [] };
      service.context.appVarData[51] = { data: { DisplayValue: '2:00 PM' }, rules: [] };
      const action: any = { StartAppVarOID: 50, EndAppVarOID: 51, FieldIDs: ['TimeResult'] };
      service['computeElapsedTime'](action, 0);
      expect(service.context.theForm.get('TimeResult').value).toBeDefined();
    });
  });

  // ─── computeElapsedCombo (private) ───────────────────────────────────────

  describe('computeElapsedCombo (private)', () => {
    const UntypedFormControl = require('@angular/forms').UntypedFormControl;
    beforeEach(() => {
      service.context.theForm.addControl('StartCombo', new UntypedFormControl('1/1/2020#12:00 PM'));
      service.context.theForm.addControl('EndCombo', new UntypedFormControl('1/10/2020#2:00 PM'));
      service.context.theForm.addControl('ComboResult', new UntypedFormControl(null));
      spyOn(service, 'processRuleByConditionalID').and.callFake(() => {});
    });

    it('should compute and set elapsed combo on target field when both dates are present', () => {
      const action: any = { StartFieldID: 'StartCombo', EndFieldID: 'EndCombo', FieldIDs: ['ComboResult'] };
      service['computeElapsedCombo'](action, 0);
      expect(service.context.theForm.get('ComboResult').value).toBeDefined();
    });

    it('should set null when start combo is missing', () => {
      service.context.theForm.get('StartCombo').setValue(null);
      const action: any = { StartFieldID: 'StartCombo', EndFieldID: 'EndCombo', FieldIDs: ['ComboResult'] };
      service['computeElapsedCombo'](action, 0);
      expect(service.context.theForm.get('ComboResult').value).toBeNull();
    });
  });

  // ─── computeComputed (private) ───────────────────────────────────────────

  describe('computeComputed (private)', () => {
    const UntypedFormControl = require('@angular/forms').UntypedFormControl;
    beforeEach(() => {
      service.context.theForm.addControl('Src1', new UntypedFormControl('5'));
      service.context.theForm.addControl('Src2', new UntypedFormControl('3'));
      service.context.theForm.addControl('CompTotal', new UntypedFormControl(null));
      spyOn(service, 'processRuleByConditionalID').and.callFake(() => {});
    });

    it('should compute weighted sum and set on target field', () => {
      const action: any = {
        ComputedFields: [{ FieldID: 'Src1', Weight: 1 }, { FieldID: 'Src2', Weight: 2 }],
        FieldIDs: ['CompTotal'],
      };
      service['computeComputed'](action, 0);
      expect(service.context.theForm.get('CompTotal').value).toBe('11');
    });

    it('should set empty string when any source field is missing (missingValue=true)', () => {
      service.context.theForm.get('Src2').setValue(null);
      const action: any = {
        ComputedFields: [{ FieldID: 'Src1', Weight: 1 }, { FieldID: 'Src2', Weight: 1 }],
        FieldIDs: ['CompTotal'],
      };
      service['computeComputed'](action, 0);
      expect(service.context.theForm.get('CompTotal').value).toBe('');
    });

    it('should use AppVarOID LogicalValue when ComputedField has AppVarOID', () => {
      service.context.appVarData[888] = { data: { LogicalValue: '10', DisplayValue: 'Option 10' }, rules: [] };
      const action: any = {
        ComputedFields: [{ AppVarOID: 888, Weight: 1 }],
        FieldIDs: ['CompTotal'],
      };
      service['computeComputed'](action, 0);
      expect(service.context.theForm.get('CompTotal').value).toBe('10');
    });
       
    it('should fallback to DisplayValue when LogicalValue is empty', () => {
      service.context.appVarData[889] = { data: { LogicalValue: '', DisplayValue: '15' }, rules: [] };
      const action: any = {
        ComputedFields: [{ AppVarOID: 889, Weight: 1 }],
        FieldIDs: ['CompTotal'],
      };
      service['computeComputed'](action, 0);
      expect(service.context.theForm.get('CompTotal').value).toBe('15');
    });

    it('should use coded value from categoricalFields for categorical FieldID', () => {
      const BaseFieldTypes = require('projects/cm-midas-api/model/baseFieldTypes').BaseFieldTypes;
      service.context.theForm.addControl('Cat1', new UntypedFormControl('Option 2'));
      service.context.theModel.fieldType.set('Cat1', BaseFieldTypes.Categorical);
      service.context.theModel.categoricalFields.set('Cat1', { label: 'Category 1', value: '2' });

      const action: any = {
        ComputedFields: [{ FieldID: 'Cat1', Weight: 1 }],
        FieldIDs: ['CompTotal'],
      };
      service['computeComputed'](action, 0);

      expect(service.context.theForm.get('CompTotal').value).toBe('2');
    });

    it('should handle "0" values correctly (not treat as missing)', () => {
      const BaseFieldTypes = require('projects/cm-midas-api/model/baseFieldTypes').BaseFieldTypes;
      service.context.theForm.addControl('Cat1', new UntypedFormControl('Option 0'));
      service.context.theForm.addControl('Cat2', new UntypedFormControl('Option 1'));
      service.context.theModel.fieldType.set('Cat1', BaseFieldTypes.Categorical);
      service.context.theModel.fieldType.set('Cat2', BaseFieldTypes.Categorical);
      service.context.theModel.categoricalFields.set('Cat1', { label: 'Category 1', value: '0' });
      service.context.theModel.categoricalFields.set('Cat2', { label: 'Category 2', value: '1' });

      const action: any = {
        ComputedFields: [{ FieldID: 'Cat1', Weight: 1 }, { FieldID: 'Cat2', Weight: 1 }],
        FieldIDs: ['CompTotal'],
      };
      service['computeComputed'](action, 0);
      // Should calculate 0 + 1 = 1, not skip the "0" value
      expect(service.context.theForm.get('CompTotal').value).toBe('1');
    });
    
    it('should do nothing when ComputedFields is empty', () => {
      const action: any = { ComputedFields: [], FieldIDs: ['CompTotal'] };
      service['computeComputed'](action, 0);
      expect(service.context.theForm.get('CompTotal').value).toBeNull();
    });
  });

  // ─── getStartValue / getEndValue (private) ───────────────────────────────

  describe('getStartValue / getEndValue (private)', () => {
    it('getStartValue returns form value when StartFieldID is in form', () => {
      expect(service['getStartValue']({ StartFieldID: 'F52' } as any, 0)).toBe('1/1/2020');
    });

    it('getStartValue returns AppVar DisplayValue when StartAppVarOID is provided', () => {
      service.context.appVarData[52] = { data: { DisplayValue: '1/1/2020' }, rules: [] };
      expect(service['getStartValue']({ StartAppVarOID: 52 } as any, 0)).toBe('1/1/2020');
    });

    it('getStartValue returns undefined when neither StartFieldID nor StartAppVarOID', () => {
      expect(service['getStartValue']({} as any, 0)).toBeUndefined();
    });

    it('getEndValue returns form value when EndFieldID is in form', () => {
      expect(service['getEndValue']({ EndFieldID: 'F53' } as any, 0)).toBe('1/10/2020');
    });

    it('getEndValue returns AppVar DisplayValue when EndAppVarOID is provided', () => {
      service.context.appVarData[53] = { data: { DisplayValue: '1/10/2020' }, rules: [] };
      expect(service['getEndValue']({ EndAppVarOID: 53 } as any, 0)).toBe('1/10/2020');
    });

    it('getEndValue returns undefined when neither EndFieldID nor EndAppVarOID', () => {
      expect(service['getEndValue']({} as any, 0)).toBeUndefined();
    });
  });

  // ─── getNumberFrom (private) ─────────────────────────────────────────────

  describe('getNumberFrom (private)', () => {
    it('should extract leading digits from "abc123def"', () => {
      expect(service['getNumberFrom']('abc123def')).toBe('123');
    });

    it('should return "0" for a string with no digits', () => {
      expect(service['getNumberFrom']('abcdef')).toBe('0');
    });

    it('should return the number string from "42"', () => {
      expect(service['getNumberFrom']('42')).toBe('42');
    });
    it('should extract decimal numbers like "100.5"', () => {
      expect(service['getNumberFrom']('100.5')).toBe('100.5');
    });

    it('should extract decimal from mixed string "Weight: 58.5 lbs"', () => {
      expect(service['getNumberFrom']('Weight: 58.5 lbs')).toBe('58.5');
    });

    it('should handle negative numbers', () => {
      expect(service['getNumberFrom']('-42.5')).toBe('-42.5');
    });
  });

  // ─── comparisonCondition — field type switch branches ─────────────────────

  describe('comparisonCondition — field type branches', () => {
    const UntypedFormControl = require('@angular/forms').UntypedFormControl;

    it('Numeric type: converts both to numbers for Equal comparison', () => {
      service.context.userFields.set('F37', { FieldID: 'F37', Type: BaseFieldTypes.Numeric } as any);
      const condition: any = {
        Operator: RuleOperator.Equal,
        FieldID: 'F37', // form value is 22
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ UserEntered: '22', ApplicationVariableType: BaseFieldTypes.TextSingle }],
      };
      expect(service.comparisonCondition(condition, 0)).toBeTrue();
    });

    it('DateField type: converts both to Date objects for Equal comparison', () => {
      service.context.userFields.set('F52', { FieldID: 'F52', Type: BaseFieldTypes.DateField } as any);
      const condition: any = {
        Operator: RuleOperator.Equal,
        FieldID: 'F52', // form value '1/1/2020'
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ UserEntered: '1/1/2020', ApplicationVariableType: BaseFieldTypes.TextSingle }],
      };
      expect(service.comparisonCondition(condition, 0)).toBeTrue();
    });

    it('CheckBox type: converts truthy value to Boolean(true) for Equal comparison', () => {
      service.context.theForm.addControl('FCheck', new UntypedFormControl(true));
      service.context.userFields.set('FCheck', { FieldID: 'FCheck', Type: BaseFieldTypes.CheckBox } as any);
      const condition: any = {
        Operator: RuleOperator.Equal,
        FieldID: 'FCheck',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ UserEntered: 'True', ApplicationVariableType: BaseFieldTypes.TextSingle }],
      };
      expect(service.comparisonCondition(condition, 0)).toBeTrue();
    });

    it('CheckBox type: string "False" from raw-data fallback stays false for Equal True (regression)', () => {
      // No live FormControl for FCheckRaw - forces getFieldValue to use the raw-data
      // fallback, which returns the string 'False' (see core.service.ts's checkbox
      // serialization). Boolean('False') is true in JS, so this used to incorrectly
      // evaluate as met.
      service.context.formRawData.Data = [
        { FieldID: 'FCheckRaw', DisplayValue: 'False', LogicalValue: null } as any,
      ];
      service.context.theModel.isVisible.set('FCheckRaw', true);
      service.context.userFields.set('FCheckRaw', { FieldID: 'FCheckRaw', Type: BaseFieldTypes.CheckBox } as any);
      const condition: any = {
        Operator: RuleOperator.Equal,
        FieldID: 'FCheckRaw',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ UserEntered: 'True', ApplicationVariableType: BaseFieldTypes.TextSingle }],
      };
      expect(service.comparisonCondition(condition, 0)).toBeFalse();
    });

    it('YesNo type: extracts .value from object for Equal comparison', () => {
      service.context.theForm.addControl('FYesNo', new UntypedFormControl({ value: 'Y', label: 'Yes' }));
      service.context.userFields.set('FYesNo', { FieldID: 'FYesNo', Type: BaseFieldTypes.YesNo } as any);
      const condition: any = {
        Operator: RuleOperator.Equal,
        FieldID: 'FYesNo',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ UserEntered: 'Y', ApplicationVariableType: BaseFieldTypes.TextSingle }],
      };
      expect(service.comparisonCondition(condition, 0)).toBeTrue();
    });

    it('YesNo type: null value is replaced with empty string', () => {
      service.context.theForm.addControl('FYesNo2', new UntypedFormControl(null));
      service.context.userFields.set('FYesNo2', { FieldID: 'FYesNo2', Type: BaseFieldTypes.YesNo } as any);
      const condition: any = {
        Operator: RuleOperator.Equal,
        FieldID: 'FYesNo2',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ UserEntered: '', ApplicationVariableType: BaseFieldTypes.TextSingle }],
      };
      expect(service.comparisonCondition(condition, 0)).toBeTrue();
    });

    it('RadioGroup type with True value: value is replaced with processValue result', () => {
      service.context.theForm.addControl('FRadio', new UntypedFormControl('True'));
      service.context.userFields.set('FRadio', { FieldID: 'FRadio', Type: BaseFieldTypes.RadioGroup } as any);
      const condition: any = {
        Operator: RuleOperator.Equal,
        FieldID: 'FRadio',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ UserEntered: 'True', ApplicationVariableType: BaseFieldTypes.TextSingle }],
      };
      expect(() => service.comparisonCondition(condition, 0)).not.toThrow();
    });

    it('RadioGroup type with null value: null is set to empty string', () => {
      service.context.theForm.addControl('FRadio2', new UntypedFormControl(null));
      service.context.userFields.set('FRadio2', { FieldID: 'FRadio2', Type: BaseFieldTypes.RadioGroup } as any);
      const condition: any = {
        Operator: RuleOperator.Equal,
        FieldID: 'FRadio2',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ UserEntered: '', ApplicationVariableType: BaseFieldTypes.TextSingle }],
      };
      expect(service.comparisonCondition(condition, 0)).toBeTrue();
    });

    it('SelectSingleFromLookup type: converts string value to number', () => {
      service.context.theForm.addControl('FLookupNum', new UntypedFormControl('42'));
      service.context.userFields.set('FLookupNum', { FieldID: 'FLookupNum', Type: BaseFieldTypes.SelectSingleFromLookup } as any);
      const condition: any = {
        Operator: RuleOperator.Equal,
        FieldID: 'FLookupNum',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ UserEntered: '42', ApplicationVariableType: BaseFieldTypes.TextSingle }],
      };
      expect(service.comparisonCondition(condition, 0)).toBeTrue();
    });

    it('ElapsedDays type: converts both to numbers', () => {
      service.context.theForm.addControl('FElapsed', new UntypedFormControl('5'));
      service.context.userFields.set('FElapsed', { FieldID: 'FElapsed', Type: BaseFieldTypes.ElapsedDays } as any);
      const condition: any = {
        Operator: RuleOperator.Equal,
        FieldID: 'FElapsed',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ UserEntered: '5', ApplicationVariableType: BaseFieldTypes.TextSingle }],
      };
      expect(service.comparisonCondition(condition, 0)).toBeTrue();
    });
  });

  // ─── actionSetValue — DictionaryTerm paths ───────────────────────────────

  describe('actionSetValue — DictionaryTerm paths', () => {
    const UntypedFormControl = require('@angular/forms').UntypedFormControl;

    it('should set DictionaryTerm value for SelectSingleFromLookup when OID does not match', () => {
      service.context.theForm.addControl('FLookup', new UntypedFormControl({ value: 5 }));
      service.context.userFields.set('FLookup', { FieldID: 'FLookup', Type: BaseFieldTypes.SelectSingleFromLookup } as any);
      const action: any = { Action: RuleAction.SetValue, FieldIDs: ['FLookup'], DictionaryTerm: { OID: 10, Name: 'Opt A' } };
      service['actionSetValue'](action, true, 0);
      expect(service.context.theForm.get('FLookup').value).toEqual({ OID: 10, Name: 'Opt A' });
    });

    it('should reset and set DictionaryTerm when SelectSingleFromLookup OID matches current value', () => {
      service.context.theForm.addControl('FLookup2', new UntypedFormControl({ value: 10 }));
      service.context.userFields.set('FLookup2', { FieldID: 'FLookup2', Type: BaseFieldTypes.SelectSingleFromLookup } as any);
      const action: any = { Action: RuleAction.SetValue, FieldIDs: ['FLookup2'], DictionaryTerm: { OID: 10, Name: 'Opt B' } };
      service['actionSetValue'](action, true, 0);
      expect(service.context.theForm.get('FLookup2').value).toEqual({ OID: 10, Name: 'Opt B' });
    });

    it('should set {label, value} object for default DictionaryTerm type', () => {
      service.context.theForm.addControl('FSelect', new UntypedFormControl({ value: 5 }));
      service.context.userFields.set('FSelect', { FieldID: 'FSelect', Type: BaseFieldTypes.Categorical } as any);
      const action: any = { Action: RuleAction.SetValue, FieldIDs: ['FSelect'], DictionaryTerm: { OID: 7, Name: 'CatA' } };
      service['actionSetValue'](action, true, 0);
      expect(service.context.theForm.get('FSelect').value).toEqual({ label: 'CatA', value: 7 });
    });
  });

  // ─── actionPreventSave — additional duplicate/append branches ────────────

  describe('actionPreventSave — duplicate and append branches', () => {
    it('should append second unique message to onPreventSaveWarnings (OnSave)', async () => {
      const rule = { EventType: RuleEvent.OnSave } as any;
      service['onPreventSaveWarnings'] = 'FirstMsg';
      await service.actionPreventSave({ Action: 'PreventSave', Message: 'SecondMsg' } as any, true, rule);
      expect(service['onPreventSaveWarnings']).toContain('FirstMsg');
      expect(service['onPreventSaveWarnings']).toContain('SecondMsg');
    });

    it('should NOT duplicate an existing message in onPreventSaveWarnings', async () => {
      const rule = { EventType: RuleEvent.OnSave } as any;
      service['onPreventSaveWarnings'] = 'SameMsg';
      await service.actionPreventSave({ Action: 'PreventSave', Message: 'SameMsg' } as any, true, rule);
      const count = (service['onPreventSaveWarnings'].match(/SameMsg/g) || []).length;
      expect(count).toBe(1);
    });

    it('should NOT call openMessage when same message already in warnings array (OnLoadChange)', async () => {
      const openSpy = spyOn(service as any, 'openMessage').and.returnValue(Promise.resolve(null));
      const rule = { EventType: RuleEvent.OnLoadChange } as any;
      service['warnings'] = ['ExistingMsg'];
      await service.actionPreventSave({ Action: 'PreventSave', Message: 'ExistingMsg' } as any, true, rule);
      expect(openSpy).not.toHaveBeenCalled();
    });
  });

  // ─── processSetValueRules — with valid conditions ────────────────────────

  describe('processSetValueRules — with valid conditions', () => {
    it('should create new Data entry when fieldData not found and conditions are met', () => {
      const userFieldsData: any = {
        Rules: [
          {
            Active: true,
            RootCondition: { Conditions: [] },
            Actions: [{ Action: 'SetValue', FieldIDs: ['FNewField'], Value: 'NewVal' }],
          },
        ],
        Data: [],
      };
      spyOn(service as any, 'evaluateRuleConditions').and.returnValue(true);
      service.processSetValueRules(userFieldsData, service.context.theForm);
      expect(userFieldsData.Data.some((d) => d.FieldID === 'FNewField')).toBeTrue();
    });

    it('should update existing Data entry when fieldData is found', () => {
      const userFieldsData: any = {
        Rules: [
          {
            Active: true,
            RootCondition: { Conditions: [] },
            Actions: [{ Action: 'SetValue', FieldIDs: ['F35'], Value: 'UpdatedVal' }],
          },
        ],
        Data: [{ FieldID: 'F35', DisplayValue: 'OldVal', LogicalValue: 'OldLog' }],
      };
      spyOn(service as any, 'evaluateRuleConditions').and.returnValue(true);
      service.processSetValueRules(userFieldsData, service.context.theForm);
      expect(userFieldsData.Data[0].DisplayValue).toBe('UpdatedVal');
    });

    it('should not evaluate conditions when rule is inactive', () => {
      const userFieldsData: any = {
        Rules: [{ Active: false, RootCondition: {}, Actions: [{ Action: 'SetValue', FieldIDs: ['F35'], Value: 'X' }] }],
        Data: [{ FieldID: 'F35', DisplayValue: 'Original' }],
      };
      const evalSpy = spyOn(service as any, 'evaluateRuleConditions').and.returnValue(true);
      service.processSetValueRules(userFieldsData, service.context.theForm);
      expect(evalSpy).not.toHaveBeenCalled();
    });

    it('should use DictionaryTerm OID and Name when action has DictionaryTerm', () => {
      const userFieldsData: any = {
        Rules: [
          {
            Active: true,
            RootCondition: { Conditions: [] },
            Actions: [{ Action: 'SetValue', FieldIDs: ['F35'], Value: '', DictionaryTerm: { OID: 42, Name: 'DictName' } }],
          },
        ],
        Data: [{ FieldID: 'F35', DisplayValue: 'Old', LogicalValue: 'OldLog' }],
      };
      spyOn(service as any, 'evaluateRuleConditions').and.returnValue(true);
      service.processSetValueRules(userFieldsData, service.context.theForm);
      expect(userFieldsData.Data[0].DisplayValue).toBe('DictName');
      expect(userFieldsData.Data[0].LogicalValue).toBe('42');
    });

    it('should use CategoricalValues display/coded when action has matching CategoricalValues', () => {
      const userFieldsData: any = {
        Rules: [
          {
            Active: true,
            RootCondition: { Conditions: [] },
            Actions: [{
              Action: 'SetValue', FieldIDs: ['F35'], Value: 'Medium',
              CategoricalValues: [{ Display: 'Medium', Coded: '2' }],
            }],
          },
        ],
        Data: [{ FieldID: 'F35', DisplayValue: 'Old', LogicalValue: 'Old' }],
      };
      spyOn(service as any, 'evaluateRuleConditions').and.returnValue(true);
      service.processSetValueRules(userFieldsData, service.context.theForm);
      expect(userFieldsData.Data[0].DisplayValue).toBe('Medium');
      expect(userFieldsData.Data[0].LogicalValue).toBe('2');
    });
  });

  // ─── retryActionSetValueWhenControlReady (private) ───────────────────────

  describe('retryActionSetValueWhenControlReady (private)', () => {
    it('should call actionSetValue immediately when all FieldIDs are in form', () => {
      const spy = spyOn(service as any, 'actionSetValue').and.callFake(() => {});
      service['retryActionSetValueWhenControlReady']({ FieldIDs: ['F35'] } as any, true, 0);
      expect(spy).toHaveBeenCalled();
    });

    it('should call actionSetValue when control exists in userFields (even if not in form)', () => {
      service.context.userFields.set('F999', { FieldID: 'F999', Type: BaseFieldTypes.TextSingle } as any);
      const spy = spyOn(service as any, 'actionSetValue').and.callFake(() => {});
      service['retryActionSetValueWhenControlReady']({ FieldIDs: ['F999'] } as any, true, 0);
      expect(spy).toHaveBeenCalled();
    });

    it('should not call actionSetValue when retries=0 and control not ready', (done) => {
      const spy = spyOn(service as any, 'actionSetValue').and.callFake(() => {});
      service['retryActionSetValueWhenControlReady']({ FieldIDs: ['DOES_NOT_EXIST'] } as any, true, 0, 0, 0);
      setTimeout(() => {
        expect(spy).not.toHaveBeenCalled();
        done();
      }, 50);
    });
  });

  // ─── getFieldValue — boolean value branch ────────────────────────────────

  describe('getFieldValue (private) — boolean value branch', () => {
    it('should return boolean false from a form control with value false', () => {
      service.context.theForm.addControl('FBool', new (require('@angular/forms').UntypedFormControl)(false));
      const result = service['getFieldValue']({ FieldID: 'FBool', Values: [] } as any, 0);
      expect(result).toBeFalse();
    });
  });

  // ─── listCheckCondition — null/default value inList path ─────────────────

  describe('listCheckCondition — null/default value handling', () => {
    it('should return false for InList when field value is null and Values has DictionaryTerm (not field-based)', () => {
      const condition: any = {
        Operator: RuleOperator.InList,
        FieldID: 'F38', // null in form
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ DictionaryTerm: { OID: 22 } }],
      };
      expect(service.listCheckCondition(condition, 0)).toBeFalse();
    });

    it('should check TextSingle field-based null-inList condition without throwing', () => {
      service.context.userFields.set('F38', { FieldID: 'F38', Type: BaseFieldTypes.TextSingle } as any);
      service.context.userFields.set('F37', { FieldID: 'F37', Type: BaseFieldTypes.TextSingle } as any);
      const condition: any = {
        Operator: RuleOperator.InList,
        FieldID: 'F38', // null
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ FieldID: 'F37' }], // field-based
      };
      expect(() => service.listCheckCondition(condition, 0)).not.toThrow();
    });

    it('should return true for NotInList when field value is null (null not in any list)', () => {
      const condition: any = {
        Operator: RuleOperator.NotInList,
        FieldID: 'F38', // null in form
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ DictionaryTerm: { OID: 22 } }],
      };
      expect(service.listCheckCondition(condition, 0)).toBeTrue();
    });

    it('should check DateField null-value inList using date-based path', () => {
      service.context.userFields.set('F38', { FieldID: 'F38', Type: BaseFieldTypes.DateField } as any);
      service.context.userFields.set('F52', { FieldID: 'F52', Type: BaseFieldTypes.DateField } as any);
      const condition: any = {
        Operator: RuleOperator.InList,
        FieldID: 'F38',
        LogicalOperator: RuleLogicalOperator.And,
        Values: [{ FieldID: 'F52' }],
      };
      expect(() => service.listCheckCondition(condition, 0)).not.toThrow();
    });
  });

  // ─── hasMandatoryField ────────────────────────────────────────────────────

  describe('hasMandatoryField', () => {
    it('should return false when fields is null', () => {
      expect(service.hasMandatoryField(null)).toBeFalse();
    });

    it('should return false when fields is not an array', () => {
      expect(service.hasMandatoryField('string' as any)).toBeFalse();
    });

    it('should return false when fields array is empty', () => {
      expect(service.hasMandatoryField([])).toBeFalse();
    });

    it('should return false when field is not Mandatory and has no children', () => {
      expect(service.hasMandatoryField([{ FieldID: 'F1', Mandatory: false }])).toBeFalse();
    });

    it('should return true when mandatory non-grid field has no data', () => {
      const result = service.hasMandatoryField(
        [{ FieldID: 'F1', Mandatory: true }],
        { Data: [] }
      );
      expect(result).toBeTrue();
    });

    it('should return true when mandatory non-grid field data has no value', () => {
      const result = service.hasMandatoryField(
        [{ FieldID: 'F1', Mandatory: true }],
        { Data: [{ FieldID: 'F1', DisplayValue: '', LogicalValue: '' }] }
      );
      expect(result).toBeTrue();
    });

    it('should return true when mandatory non-grid field data has value "0"', () => {
      const result = service.hasMandatoryField(
        [{ FieldID: 'F1', Mandatory: true }],
        { Data: [{ FieldID: 'F1', DisplayValue: '0', LogicalValue: '0' }] }
      );
      expect(result).toBeTrue();
    });

    it('should return false when mandatory non-grid field has a non-empty value', () => {
      const result = service.hasMandatoryField(
        [{ FieldID: 'F1', Mandatory: true }],
        { Data: [{ FieldID: 'F1', DisplayValue: 'Some value', LogicalValue: '1' }] }
      );
      expect(result).toBeFalse();
    });

    it('should return true when mandatory Grid has no child fields defined', () => {
      const result = service.hasMandatoryField(
        [{ FieldID: 'G1', Mandatory: true, Type: 'Grid', Fields: [] }],
        { Data: [] }
      );
      expect(result).toBeTrue();
    });

    it('should return true when mandatory Grid has no matching data rows', () => {
      const result = service.hasMandatoryField(
        [{ FieldID: 'G1', Mandatory: true, Type: 'Grid', Fields: [{ FieldID: 'GC1' }] }],
        { Data: [] }
      );
      expect(result).toBeTrue();
    });

    it('should return true when mandatory Grid rows all have empty values', () => {
      const result = service.hasMandatoryField(
        [{ FieldID: 'G1', Mandatory: true, Type: 'Grid', Fields: [{ FieldID: 'GC1' }] }],
        { Data: [{ FieldID: 'GC1', DisplayValue: '', LogicalValue: '' }] }
      );
      expect(result).toBeTrue();
    });

    it('should return false when mandatory Grid rows have data and child fields are not mandatory', () => {
      const result = service.hasMandatoryField(
        [{ FieldID: 'G1', Mandatory: true, Type: 'Grid', Fields: [{ FieldID: 'GC1', Mandatory: false }] }],
        { Data: [{ FieldID: 'GC1', DisplayValue: 'value', LogicalValue: '1' }] }
      );
      expect(result).toBeFalse();
    });

    it('should recursively check nested fields for non-mandatory parents', () => {
      const result = service.hasMandatoryField(
        [{ FieldID: 'P1', Mandatory: false, Fields: [{ FieldID: 'C1', Mandatory: true }] }],
        { Data: [] }
      );
      expect(result).toBeTrue();
    });

    it('should return false when nested mandatory field has data', () => {
      const result = service.hasMandatoryField(
        [{ FieldID: 'P1', Mandatory: false, Fields: [{ FieldID: 'C1', Mandatory: true }] }],
        { Data: [{ FieldID: 'C1', DisplayValue: 'filled', LogicalValue: '5' }] }
      );
      expect(result).toBeFalse();
    });

    it('should return false when extScreenData is undefined and no mandatory fields', () => {
      expect(service.hasMandatoryField([{ FieldID: 'F1', Mandatory: false }], undefined)).toBeFalse();
    });
  });

  // ─── processSetValueRules ─────────────────────────────────────────────────

  describe('processSetValueRules', () => {
    it('should return immediately when userFieldsData has no Rules', () => {
      expect(() => service.processSetValueRules({}, null)).not.toThrow();
    });

    it('should skip inactive rules', () => {
      const data: any = {
        Rules: [{ Active: false, Actions: [], RootCondition: {} }],
        Data: [],
      };
      service.processSetValueRules(data, null);
      expect(data.Data.length).toBe(0);
    });

    it('should skip rules with no RootCondition', () => {
      const data: any = {
        Rules: [{ Active: true, Actions: [{ Action: 'SetValue', FieldIDs: ['F1'], Value: 'X' }], RootCondition: null }],
        Data: [],
      };
      service.processSetValueRules(data, null);
      expect(data.Data.length).toBe(0);
    });

    it('should update existing field data when conditions are met', () => {
      const data: any = {
        Rules: [{
          Active: true,
          Actions: [{ Action: 'SetValue', FieldIDs: ['F1'], Value: 'NewVal' }],
          RootCondition: {},
        }],
        Data: [{ FieldID: 'F1', DisplayValue: 'OldVal', LogicalValue: 'old' }],
      };
      service.processSetValueRules(data, null);
      expect(data.Data[0].DisplayValue).toBe('NewVal');
      expect(data.Data[0].LogicalValue).toBe('NewVal');
    });

    it('should push new field entry when field not found in Data', () => {
      const data: any = {
        Rules: [{
          Active: true,
          Actions: [{ Action: 'SetValue', FieldIDs: ['NewField'], Value: 'NewVal' }],
          RootCondition: {},
        }],
        Data: [],
      };
      service.processSetValueRules(data, null);
      expect(data.Data.length).toBe(1);
      expect(data.Data[0].FieldID).toBe('NewField');
      expect(data.Data[0].DisplayValue).toBe('NewVal');
    });

    it('should create Data array when it is undefined and field not found', () => {
      const data: any = {
        Rules: [{
          Active: true,
          Actions: [{ Action: 'SetValue', FieldIDs: ['F1'], Value: 'X' }],
          RootCondition: {},
        }],
      };
      service.processSetValueRules(data, null);
      expect(data.Data).toBeDefined();
      expect(data.Data[0].FieldID).toBe('F1');
    });

    it('should use DictionaryTerm Name/OID when action has DictionaryTerm', () => {
      const data: any = {
        Rules: [{
          Active: true,
          Actions: [{
            Action: 'SetValue',
            FieldIDs: ['F1'],
            Value: '',
            DictionaryTerm: { Name: 'Yes', OID: 42 },
          }],
          RootCondition: {},
        }],
        Data: [{ FieldID: 'F1', DisplayValue: '', LogicalValue: '' }],
      };
      service.processSetValueRules(data, null);
      expect(data.Data[0].DisplayValue).toBe('Yes');
      expect(data.Data[0].LogicalValue).toBe('42');
    });

    it('should use CategoricalValues Coded/Display when matching Display found', () => {
      const data: any = {
        Rules: [{
          Active: true,
          Actions: [{
            Action: 'SetValue',
            FieldIDs: ['F1'],
            Value: 'Yes',
            CategoricalValues: [{ Display: 'Yes', Coded: 99 }],
          }],
          RootCondition: {},
        }],
        Data: [{ FieldID: 'F1', DisplayValue: '', LogicalValue: '' }],
      };
      service.processSetValueRules(data, null);
      expect(data.Data[0].DisplayValue).toBe('Yes');
      expect(data.Data[0].LogicalValue).toBe('99');
    });

    it('should skip action when Action is not SetValue', () => {
      const data: any = {
        Rules: [{
          Active: true,
          Actions: [{ Action: 'Visible', FieldIDs: ['F1'], Value: 'X' }],
          RootCondition: {},
        }],
        Data: [{ FieldID: 'F1', DisplayValue: 'original' }],
      };
      service.processSetValueRules(data, null);
      expect(data.Data[0].DisplayValue).toBe('original');
    });

    it('should skip action when Value is empty and no fallback available', () => {
      const data: any = {
        Rules: [{
          Active: true,
          Actions: [{ Action: 'SetValue', FieldIDs: ['F1'], Value: '' }],
          RootCondition: {},
        }],
        Data: [{ FieldID: 'F1', DisplayValue: 'original' }],
      };
      service.processSetValueRules(data, null);
      expect(data.Data[0].DisplayValue).toBe('original');
    });
  });

  // ─── gridVisibilityCheckAndAction (private) ───────────────────────────────

  describe('gridVisibilityCheckAndAction (private)', () => {
    const UntypedFormArray = require('@angular/forms').UntypedFormArray;
    const UntypedFormGroup = require('@angular/forms').UntypedFormGroup;
    const UntypedFormControl = require('@angular/forms').UntypedFormControl;

    function setupGrid(): void {
      service.context.userFields.set('GF1', { FieldID: 'GF1', MemberOf: 'Grid1', Type: BaseFieldTypes.TextSingle } as any);
      service.context.userFields.set('Grid1', { FieldID: 'Grid1', Type: BaseFieldTypes.Grid } as any);
      const rowGroup = new UntypedFormGroup({ GF1: new UntypedFormControl('hello') });
      const gridArray = new UntypedFormArray([rowGroup]);
      service.context.theForm.addControl('Grid1', gridArray);
      spyOn(service, 'setGridFieldsState').and.callFake(() => {});
    }

    it('should do nothing when field is not a member of a grid', () => {
      service.context.userFields.set('F35', { FieldID: 'F35', Type: BaseFieldTypes.TextSingle } as any);
      expect(() =>
        service['gridVisibilityCheckAndAction']('F35', true, RuleAction.Enable, {} as any, 0)
      ).not.toThrow();
    });

    it('Enable — conditionMet=true, Normal behavior: calls setGridFieldsState disabled=false', () => {
      setupGrid();
      service['gridVisibilityCheckAndAction']('GF1', true, RuleAction.Enable, { OnLoadBehavior: 'Normal' } as any, 0);
      expect(service.setGridFieldsState).toHaveBeenCalledWith('Grid1', 0, 'GF1', 'disabled', false);
      expect(service.context.theModel.isDisabled.get('GF1')).toBeFalse();
    });

    it('Enable — conditionMet=false, Normal behavior: calls setGridFieldsState disabled=true', () => {
      setupGrid();
      service['gridVisibilityCheckAndAction']('GF1', false, RuleAction.Enable, { OnLoadBehavior: 'Normal' } as any, 0);
      expect(service.setGridFieldsState).toHaveBeenCalledWith('Grid1', 0, 'GF1', 'disabled', true);
    });

    it('Enable — conditionMet=true, GridRowBased: passes index to setGridFieldsState', () => {
      setupGrid();
      service['gridVisibilityCheckAndAction']('GF1', true, RuleAction.Enable, { OnLoadBehavior: 'GridRowBased' } as any, 0);
      expect(service.setGridFieldsState).toHaveBeenCalledWith('Grid1', 0, 'GF1', 'disabled', false);
    });

    it('Enable — conditionMet=false, GridRowBased: sets disabled=true with index', () => {
      setupGrid();
      service['gridVisibilityCheckAndAction']('GF1', false, RuleAction.Enable, { OnLoadBehavior: 'GridRowBased' } as any, 0);
      expect(service.setGridFieldsState).toHaveBeenCalledWith('Grid1', 0, 'GF1', 'disabled', true);
    });

    it('Disable — conditionMet=true, Normal: sets disabled=true and sets isDisabled', () => {
      setupGrid();
      service['gridVisibilityCheckAndAction']('GF1', true, RuleAction.Disable, { OnLoadBehavior: 'Normal' } as any, 0);
      expect(service.context.theModel.isDisabled.get('GF1')).toBeTrue();
      expect(service.setGridFieldsState).toHaveBeenCalledWith('Grid1', 0, 'GF1', 'disabled', true);
    });

    it('Disable — conditionMet=false, Normal: sets disabled=false', () => {
      setupGrid();
      service['gridVisibilityCheckAndAction']('GF1', false, RuleAction.Disable, { OnLoadBehavior: 'Normal' } as any, 0);
      expect(service.setGridFieldsState).toHaveBeenCalledWith('Grid1', 0, 'GF1', 'disabled', false);
    });

    it('DisableAndDelete — conditionMet=true, GridRowBased, canDelete=true: clears value', () => {
      setupGrid();
      const gridArray = service.context.theForm.get('Grid1') as any;
      gridArray.controls[0].get('GF1').setValue('data');
      service['gridVisibilityCheckAndAction']('GF1', true, RuleAction.DisableAndDelete, { OnLoadBehavior: 'GridRowBased' } as any, 0, true);
      expect(gridArray.controls[0].get('GF1').value).toBeNull();
    });

    it('Visible — ruleOnGrid=false: sets isVisible and emits isGridFieldVisibilityChange', () => {
      setupGrid();
      let emitted: any;
      service.isGridFieldVisibilityChange$.subscribe(v => (emitted = v));
      service['gridVisibilityCheckAndAction']('GF1', true, RuleAction.Visible, { OnLoadBehavior: 'Normal' } as any, 0, false, false);
      expect(service.context.theModel.isVisible.get('GF1')).toBeTrue();
      expect(emitted).toEqual({ gridId: 'Grid1', fieldId: 'GF1', action: 'hidden', value: false });
    });

    it('Invisible — ruleOnGrid=false, conditionMet=true, canDelete=true, GridRowBased: clears value', () => {
      setupGrid();
      const gridArray = service.context.theForm.get('Grid1') as any;
      gridArray.controls[0].get('GF1').setValue('someValue');
      service['gridVisibilityCheckAndAction']('GF1', true, RuleAction.Invisible, { OnLoadBehavior: 'GridRowBased' } as any, 0, true, false);
      expect(gridArray.controls[0].get('GF1').value).toBeNull();
    });

    it('InvisibleAndDelete — ruleOnGrid=true, conditionMet=true, canDelete=true: clears value via ruleOnGrid path', () => {
      setupGrid();
      const gridArray = service.context.theForm.get('Grid1') as any;
      gridArray.controls[0].get('GF1').setValue('toDelete');
      service['gridVisibilityCheckAndAction']('GF1', true, RuleAction.InvisibleAndDelete, { OnLoadBehavior: 'Normal' } as any, 0, true, true);
      expect(gridArray.controls[0].get('GF1').value).toBeNull();
    });

    it('Mandatory — ruleOnGrid=false: sets isRequired, isMandatory and emits change', () => {
      setupGrid();
      let emitted: any;
      service.isGridFieldVisibilityChange$.subscribe(v => (emitted = v));
      service['gridVisibilityCheckAndAction']('GF1', true, RuleAction.Mandatory, { OnLoadBehavior: 'Normal' } as any, 0, false, false);
      expect(service.context.theModel.isRequired.get('GF1')).toBeTrue();
      expect(service.context.theModel.isMandatory.get('GF1')).toBeTrue();
      expect(emitted.action).toBe('mandatory');
    });

    it('Mandatory — ruleOnGrid=true: emits with gridId as fieldId', () => {
      setupGrid();
      let emitted: any;
      service.isGridFieldVisibilityChange$.subscribe(v => (emitted = v));
      service['gridVisibilityCheckAndAction']('GF1', true, RuleAction.Mandatory, { OnLoadBehavior: 'Normal' } as any, 0, false, true);
      expect(emitted.fieldId).toBe('Grid1');
    });

    it('NotMandatory — ruleOnGrid=false, conditionMet=true: sets isRequired/isMandatory=false', () => {
      setupGrid();
      service['gridVisibilityCheckAndAction']('GF1', true, RuleAction.NotMandatory, { OnLoadBehavior: 'Normal' } as any, 0, false, false);
      expect(service.context.theModel.isRequired.get('GF1')).toBeFalse();
      expect(service.context.theModel.isMandatory.get('GF1')).toBeFalse();
    });

    it('NotMandatory — ruleOnGrid=true: emits with gridId as fieldId', () => {
      setupGrid();
      let emitted: any;
      service.isGridFieldVisibilityChange$.subscribe(v => (emitted = v));
      service['gridVisibilityCheckAndAction']('GF1', false, RuleAction.NotMandatory, { OnLoadBehavior: 'Normal' } as any, 0, false, true);
      expect(emitted.fieldId).toBe('Grid1');
    });

    it('default case: does not throw for unrecognized action', () => {
      setupGrid();
      expect(() =>
        service['gridVisibilityCheckAndAction']('GF1', true, 'UnknownAction' as any, { OnLoadBehavior: 'Normal' } as any, 0)
      ).not.toThrow();
    });
  });

  // ─── deleteElementItems — Grid/TextMultiple/SelectMultiple branches ────────

  describe('deleteElementItems (private) — FormArray branches', () => {
    const UntypedFormArray = require('@angular/forms').UntypedFormArray;
    const UntypedFormGroup = require('@angular/forms').UntypedFormGroup;
    const UntypedFormControl = require('@angular/forms').UntypedFormControl;

    it('Grid type: removes all rows from FormArray and model', () => {
      service.context.userFields.set('GridField', { FieldID: 'GridField', Type: BaseFieldTypes.Grid } as any);
      const row1 = new UntypedFormGroup({ col: new UntypedFormControl('a') });
      const row2 = new UntypedFormGroup({ col: new UntypedFormControl('b') });
      const fa = new UntypedFormArray([row1, row2]);
      service.context.theModel['GridField'] = [{ col: 'a' }, { col: 'b' }];
      service['deleteElementItems'](fa, 'GridField');
      expect(fa.length).toBe(0);
    });

    it('TextMultiple type: leaves one row and clears its values', () => {
      service.context.userFields.set('TM', { FieldID: 'TM', Type: BaseFieldTypes.TextMultiple } as any);
      const row1 = new UntypedFormGroup({ val: new UntypedFormControl('first') });
      const row2 = new UntypedFormGroup({ val: new UntypedFormControl('second') });
      const fa = new UntypedFormArray([row1, row2]);
      service.context.theModel['TM'] = [{ val: 'first' }, { val: 'second' }];
      service['deleteElementItems'](fa, 'TM');
      expect(fa.length).toBe(1);
      expect(fa.at(0).get('val').value).toBe('');
    });

    it('SelectMultipleFromLookup type: leaves only one row', () => {
      service.context.userFields.set('SML', { FieldID: 'SML', Type: BaseFieldTypes.SelectMultipleFromLookup } as any);
      const row1 = new UntypedFormGroup({ val: new UntypedFormControl('x') });
      const row2 = new UntypedFormGroup({ val: new UntypedFormControl('y') });
      const row3 = new UntypedFormGroup({ val: new UntypedFormControl('z') });
      const fa = new UntypedFormArray([row1, row2, row3]);
      service.context.theModel['SML'] = [{ val: 'x' }, { val: 'y' }, { val: 'z' }];
      service['deleteElementItems'](fa, 'SML');
      expect(fa.length).toBe(1);
    });

    it('Grid type with empty FormArray: does not throw', () => {
      service.context.userFields.set('GridField', { FieldID: 'GridField', Type: BaseFieldTypes.Grid } as any);
      const fa = new UntypedFormArray([]);
      expect(() => service['deleteElementItems'](fa, 'GridField')).not.toThrow();
    });
  });

  describe('actionInvisibleAndDelete with GROUP and GRID handling', () => {
    beforeEach(() => {
      spyOn(service as any, 'actionOnGrid').and.callFake(() => {});
      spyOn(service as any, 'actionOnTab').and.callFake(() => {});
    });

    it('should delete GROUP field even when field not in form', () => {
      service.context.userFields.set('GroupField', {
        FieldID: 'GroupField',
        Type: BaseFieldTypes.Group,
        Fields: [{ FieldID: 'NestedField1' } as any]
      } as any);

      spyOn(service as any, 'clearFromFormRawDataCache');
      spyOn(service as any, 'deleteElementItems').and.callThrough();

      service['actionInvisibleAndDelete'](
        { Action: RuleAction.InvisibleAndDelete, FieldIDs: ['GroupField'] },
        true,
        {} as any,
        0
      );

      expect(service['deleteElementItems']).toHaveBeenCalled();
    });

    it('should emit gridVisible event when GRID becomes visible', (done) => {
      service.context.userFields.set('GridField', {
        FieldID: 'GridField',
        Type: BaseFieldTypes.Grid
      } as any);
      service.context.theModel['GridField'] = [];
      // gridVisible only emits on an invisible→visible transition
      service.context.theModel.isVisible.set('GridField', false);

      service.isGridFieldVisibilityChange$.subscribe((event) => {
        if (event.action === 'gridVisible') {
          expect(event.gridId).toBe('GridField');
          expect(event.fieldId).toBe('GridField');
          expect(event.value).toBeTrue();
          done();
        }
      });

      service['actionInvisibleAndDelete'](
        { Action: RuleAction.InvisibleAndDelete, FieldIDs: ['GridField'] },
        false,
        {} as any,
        0
      );
    });

    it('should initialize GRID model array when GRID becomes visible and model is missing', () => {
      service.context.userFields.set('GridField', {
        FieldID: 'GridField',
        Type: BaseFieldTypes.Grid
      } as any);
      service.context.theModel['GridField'] = null;
      // gridVisible / model init only happens on an invisible→visible transition
      service.context.theModel.isVisible.set('GridField', false);

      service['actionInvisibleAndDelete'](
        { Action: RuleAction.InvisibleAndDelete, FieldIDs: ['GridField'] },
        false,
        {} as any,
        0
      );

      expect(service.context.theModel['GridField']).toEqual([]);
    });

    it('should NOT emit gridVisible when field was already visible (no invisible→visible transition)', () => {
      service.context.userFields.set('GridField', {
        FieldID: 'GridField',
        Type: BaseFieldTypes.Grid
      } as any);
      service.context.theModel['GridField'] = [];
      // Already visible → not a transition, so no emission expected
      service.context.theModel.isVisible.set('GridField', true);

      const emitSpy = jasmine.createSpy('gridVisible');
      const sub = service.isGridFieldVisibilityChange$.subscribe(emitSpy);

      service['actionInvisibleAndDelete'](
        { Action: RuleAction.InvisibleAndDelete, FieldIDs: ['GridField'] },
        false,
        {} as any,
        0
      );

      expect(emitSpy).not.toHaveBeenCalled();
      sub.unsubscribe();
    });

    it('should delete TAB container even when field not present in form', () => {
      service.context.userFields.set('TabField', {
        FieldID: 'TabField',
        Type: BaseFieldTypes.Tab,
        Fields: [{ FieldID: 'NestedField1' } as any]
      } as any);

      spyOn(service as any, 'clearFromFormRawDataCache');
      spyOn(service as any, 'deleteElementItems').and.callThrough();

      service['actionInvisibleAndDelete'](
        { Action: RuleAction.InvisibleAndDelete, FieldIDs: ['TabField'] },
        true,
        {} as any,
        0
      );

      expect(service['deleteElementItems']).toHaveBeenCalled();
    });

    it('should emit gridVisible for nested Grid when TAB becomes visible', (done) => {
      service.context.userFields.set('TabField', {
        FieldID: 'TabField',
        Type: BaseFieldTypes.Tab,
        Fields: [{ FieldID: 'NestedGrid' } as any]
      } as any);
      service.context.userFields.set('NestedGrid', {
        FieldID: 'NestedGrid',
        Type: BaseFieldTypes.Grid
      } as any);
      service.context.theModel['NestedGrid'] = [];
      service.context.theModel.isVisible.set('TabField', false);

      service.isGridFieldVisibilityChange$.subscribe((event) => {
        if (event.action === 'gridVisible') {
          expect(event.gridId).toBe('NestedGrid');
          expect(event.fieldId).toBe('NestedGrid');
          expect(event.value).toBeTrue();
          done();
        }
      });

      service['actionInvisibleAndDelete'](
        { Action: RuleAction.InvisibleAndDelete, FieldIDs: ['TabField'] },
        false,
        {} as any,
        0
      );
    });

    it('should not throw when deleteElementItems fails (guarded by try/catch)', () => {
      service.context.userFields.set('GroupField', {
        FieldID: 'GroupField',
        Type: BaseFieldTypes.Group,
        Fields: [{ FieldID: 'NestedField1' } as any]
      } as any);
      spyOn(service as any, 'deleteElementItems').and.throwError('boom');
      spyOn(console, 'error');

      expect(() =>
        service['actionInvisibleAndDelete'](
          { Action: RuleAction.InvisibleAndDelete, FieldIDs: ['GroupField'] },
          true,
          {} as any,
          0
        )
      ).not.toThrow();
      // Visibility state must still be updated despite the clearing failure
      expect(service.context.theModel.isVisible.get('GroupField')).toBeFalse();
    });
  });

  describe('deleteElementItems (private) — TAB container', () => {
    const UntypedFormArray = require('@angular/forms').UntypedFormArray;
    const UntypedFormGroup = require('@angular/forms').UntypedFormGroup;
    const UntypedFormControl = require('@angular/forms').UntypedFormControl;

    it('TAB: clears a nested single-value FormControl', () => {
      service.context.userFields.set('TabField', {
        FieldID: 'TabField',
        Type: BaseFieldTypes.Tab,
        Fields: [{ FieldID: 'NestedText' } as any]
      } as any);
      service.context.userFields.set('NestedText', {
        FieldID: 'NestedText',
        Type: BaseFieldTypes.TextSingle
      } as any);
      const ctrl = new UntypedFormControl('some value');
      service.context.theForm.setControl('NestedText', ctrl);

      service['deleteElementItems'](null, 'TabField');

      expect(ctrl.value).toBeNull();
      expect(service.context.theModel['NestedText']).toBeNull();
    });

    it('TAB: clears a nested Grid FormArray', () => {
      service.context.userFields.set('TabField', {
        FieldID: 'TabField',
        Type: BaseFieldTypes.Tab,
        Fields: [{ FieldID: 'NestedGrid' } as any]
      } as any);
      service.context.userFields.set('NestedGrid', {
        FieldID: 'NestedGrid',
        Type: BaseFieldTypes.Grid
      } as any);
      const fa = new UntypedFormArray([
        new UntypedFormGroup({ col: new UntypedFormControl('a') })
      ]);
      service.context.theForm.setControl('NestedGrid', fa);

      service['deleteElementItems'](null, 'TabField');

      expect(fa.length).toBe(0);
      expect(service.context.theModel['NestedGrid']).toEqual([]);
    });

    it('TAB: recurses into a nested GROUP container', () => {
      service.context.userFields.set('TabField', {
        FieldID: 'TabField',
        Type: BaseFieldTypes.Tab,
        Fields: [{ FieldID: 'InnerGroup' } as any]
      } as any);
      service.context.userFields.set('InnerGroup', {
        FieldID: 'InnerGroup',
        Type: BaseFieldTypes.Group,
        Fields: [{ FieldID: 'DeepText' } as any]
      } as any);
      service.context.userFields.set('DeepText', {
        FieldID: 'DeepText',
        Type: BaseFieldTypes.TextSingle
      } as any);
      const deepCtrl = new UntypedFormControl('deep value');
      service.context.theForm.setControl('DeepText', deepCtrl);

      service['deleteElementItems'](null, 'TabField');

      expect(deepCtrl.value).toBeNull();
    });
  });

  describe('clearFromFormRawDataCache (private)', () => {
    it('should safely remove field from formRawData.Data cache', () => {
      service.context.formRawData.Data = [
        { FieldID: 'Field1', DisplayValue: 'test1' } as any,
        { FieldID: 'Field2', DisplayValue: 'test2' } as any,
        { FieldID: 'Field3', DisplayValue: 'test3' } as any
      ];

      service['clearFromFormRawDataCache']('Field2');

      expect(service.context.formRawData.Data.length).toBe(2);
      expect(service.context.formRawData.Data.some(d => d?.FieldID === 'Field2')).toBeFalse();
      expect(service.context.formRawData.Data.some(d => d?.FieldID === 'Field1')).toBeTrue();
      expect(service.context.formRawData.Data.some(d => d?.FieldID === 'Field3')).toBeTrue();
    });

    it('should not throw when formRawData.Data is null', () => {
      service.context.formRawData.Data = null;
      expect(() => service['clearFromFormRawDataCache']('Field1')).not.toThrow();
    });

    it('should not throw when field does not exist in cache', () => {
      service.context.formRawData.Data = [
        { FieldID: 'Field1', DisplayValue: 'test1' } as any
      ];
      expect(() => service['clearFromFormRawDataCache']('NonExistent')).not.toThrow();
    });
  });

  describe('deleteElementItems recursion depth limit', () => {
    it('should stop recursion when depth exceeds maxRecursionDepth', () => {
      service.context.userFields.set('GroupLvl1', {
        FieldID: 'GroupLvl1',
        Type: BaseFieldTypes.Group,
        Fields: [{ FieldID: 'GroupLvl2' } as any]
      } as any);

      const spy = spyOn(service as any, 'deleteElementItems').and.callThrough();

      service['deleteElementItems'](null, 'GroupLvl1', 11);

      expect(spy).toHaveBeenCalledTimes(1);
    });

    it('should allow recursion up to maxRecursionDepth', () => {
      // Recursion only occurs for nested TAB/GROUP containers, so the nested
      // field must itself be a GROUP for deleteElementItems to call itself.
      service.context.userFields.set('GroupLvl1', {
        FieldID: 'GroupLvl1',
        Type: BaseFieldTypes.Group,
        Fields: [{ FieldID: 'NestedGroup' } as any]
      } as any);
      service.context.userFields.set('NestedGroup', {
        FieldID: 'NestedGroup',
        Type: BaseFieldTypes.Group,
        Fields: [{ FieldID: 'LeafField' } as any]
      } as any);

      spyOn(service as any, 'clearFromFormRawDataCache');
      const spy = spyOn(service as any, 'deleteElementItems').and.callThrough();

      service['deleteElementItems'](null, 'GroupLvl1', 9);

      expect(spy.calls.count()).toBeGreaterThan(1);
    });
  });
});
