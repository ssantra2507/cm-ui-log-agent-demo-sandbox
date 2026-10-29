import { TestBed } from '@angular/core/testing';
import { UntypedFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import {
  RuleAction,
  RuleEvent,
  RuleOnLoadBehavior,
  RuleOperator,
} from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { FieldRulesService } from './field-rules.service';

describe('FieldRulesService', () => {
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

  // ─── buildRulesDisplay ──────────────────────────────────────────────────────

  describe('buildRulesDisplay Tests', () => {
    it('Nullull Test', () => {
      service.buildRulesDisplay(null);
      expect(service.fieldNames.size).toEqual(0);
    });
    it('undefined Test', () => {
      service.buildRulesDisplay(undefined);
      expect(service.fieldNames.size).toEqual(0);
    });
    it('RawData empty Test', () => {
      const rawData = { RootField: { Fields: [] }, AppVars: [], Rules: [] };
      service.buildRulesDisplay(rawData);
      expect(service.fieldNames.size).toEqual(0);
    });
    it('RawData empty does not call buildFieldNames', () => {
      const rawData = { RootField: { Fields: [] }, AppVars: [], Rules: [] };
      const buildFieldNamesSpy = spyOn(service, 'buildFieldNames');
      service.buildRulesDisplay(rawData);
      expect(buildFieldNamesSpy).toHaveBeenCalledTimes(0);
    });
    it('RawData - RootField Null Test', () => {
      const rawData = { RootField: null, AppVars: [], Rules: [] };
      const buildFieldNamesSpy = spyOn(service, 'buildFieldNames');
      service.buildRulesDisplay(rawData);
      expect(buildFieldNamesSpy).toHaveBeenCalledTimes(0);
    });
    it('RawData - RootField undefined Test', () => {
      const rawData = { RootField: undefined, AppVars: [], Rules: [] };
      const buildFieldNamesSpy = spyOn(service, 'buildFieldNames');
      service.buildRulesDisplay(rawData);
      expect(buildFieldNamesSpy).toHaveBeenCalledTimes(0);
    });
    it('RawData - RootField - Fields Null Test', () => {
      const rawData = { RootField: { Fields: null }, AppVars: [], Rules: [] };
      const buildFieldNamesSpy = spyOn(service, 'buildFieldNames');
      service.buildRulesDisplay(rawData);
      expect(buildFieldNamesSpy).toHaveBeenCalledTimes(0);
    });
    it('RawData - RootField - Fields undefined Test', () => {
      const rawData = { RootField: { Fields: undefined }, AppVars: [], Rules: [] };
      const buildFieldNamesSpy = spyOn(service, 'buildFieldNames');
      service.buildRulesDisplay(rawData);
      expect(buildFieldNamesSpy).toHaveBeenCalledTimes(0);
    });
    it('RawData - RootField - Fields [] Test', () => {
      const rawData = { RootField: { Fields: [] }, AppVars: [], Rules: [] };
      const buildFieldNamesSpy = spyOn(service, 'buildFieldNames');
      service.buildRulesDisplay(rawData);
      expect(buildFieldNamesSpy).toHaveBeenCalledTimes(0);
    });
    it('RawData - RootField - Fields - Rules Null Test', () => {
      const rawData = { RootField: { Fields: [{ FieldID: '1' }] }, Rules: null };
      const buildFieldNamesSpy = spyOn(service, 'buildFieldNames');
      service.buildRulesDisplay(rawData);
      expect(buildFieldNamesSpy).toHaveBeenCalledTimes(0);
    });
    it('RawData - RootField - Fields - Rules undefined Test', () => {
      const rawData = { RootField: { Fields: [{ FieldID: '1' }] }, Rules: undefined };
      const buildFieldNamesSpy = spyOn(service, 'buildFieldNames');
      service.buildRulesDisplay(rawData);
      expect(buildFieldNamesSpy).toHaveBeenCalledTimes(0);
    });
    it('RawData - RootField - Fields - Rules [] Test', () => {
      const rawData = { RootField: { Fields: [{ FieldID: '1' }] }, Rules: [] };
      const buildFieldNamesSpy = spyOn(service, 'buildFieldNames');
      service.buildRulesDisplay(rawData);
      expect(buildFieldNamesSpy).toHaveBeenCalledTimes(0);
    });
    it('RawData - RootField - Fields - with Rules Test', () => {
      const rawData = { RootField: { Fields: [{ FieldID: '1' }] }, Rules: [{ Name: 'test' }] };
      const buildFieldNamesSpy = spyOn(service, 'buildFieldNames').and.callFake(() => {});
      const buildRuleSpy = spyOn(service, 'buildRule').and.returnValue([]);
      service.buildRulesDisplay(rawData);
      expect(buildFieldNamesSpy).toHaveBeenCalled();
      expect(buildRuleSpy).toHaveBeenCalledTimes(0);
    });
    it('RawData - with Rules AppVars Null Test', () => {
      const rawData = { RootField: { Fields: [{ FieldID: '1' }] }, Rules: [{ Name: 'test' }], AppVars: null };
      spyOn(service, 'buildFieldNames').and.callFake(() => {});
      service.buildRulesDisplay(rawData);
      expect(service.appVarNames.size).toBe(0);
    });
    it('RawData - with Rules AppVars undefined Test', () => {
      const rawData = { RootField: { Fields: [{ FieldID: '1' }] }, Rules: [{ Name: 'test' }], AppVars: undefined };
      spyOn(service, 'buildFieldNames').and.callFake(() => {});
      service.buildRulesDisplay(rawData);
      expect(service.appVarNames.size).toBe(0);
    });
    it('RawData - with Rules AppVars [] Test', () => {
      const rawData = { RootField: { Fields: [{ FieldID: '1' }] }, Rules: [{ Name: 'test' }], AppVars: [] };
      spyOn(service, 'buildFieldNames').and.callFake(() => {});
      service.buildRulesDisplay(rawData);
      expect(service.appVarNames.size).toBe(0);
    });
    it('RawData - with Rules with AppVars (OID != 2829) Test', () => {
      const rawData = {
        RootField: { Fields: [{ FieldID: '1' }] },
        Rules: [{ Name: 'test' }],
        AppVars: [{ Name: 'Name', OID: 1 }],
      };
      spyOn(service, 'buildFieldNames').and.callFake(() => {});
      service.buildRulesDisplay(rawData);
      expect(service.appVarNames.get('1')).toBe('Name');
    });
    it('RawData - with AppVar OID === 2829 uses FOCUS prefix Test', () => {
      const rawData = {
        RootField: { Fields: [{ FieldID: '1' }] },
        Rules: [{ Name: 'test' }],
        AppVars: [{ Name: 'FocusVar', OID: 2829 }],
      };
      spyOn(service, 'buildFieldNames').and.callFake(() => {});
      service.buildRulesDisplay(rawData);
      expect(service.appVarNames.get('2829')).toBe('FOCUS FocusVar:FOCUS ID NUMBER');
    });
    it('RawData - FieldIDsAffected matches field: adds ruleData', () => {
      const rawData: any = {
        RootField: { Fields: [{ FieldID: '1' }] },
        Rules: [{ Active: true, FieldIDsAffected: '1' }],
        AppVars: [{ Name: 'Name', OID: '2829' }],
      };
      spyOn(service, 'buildFieldNames').and.callFake(() => {});
      spyOn(service, 'buildRule').and.returnValue([]);
      service.buildRulesDisplay(rawData);
      expect(rawData.RootField.Fields[0].rulesDisplayData.length).toEqual(1);
      expect(rawData.RootField.Fields[0].rulesDisplayData[0].index).toEqual(1);
    });
    it('should reset all maps on each call', () => {
      service.fieldNames.set('old', 'value');
      service.buildRulesDisplay(null);
      expect(service.fieldNames.size).toBe(0);
      expect(service.appVarNames.size).toBe(0);
      expect(service.fieldInRules.size).toBe(0);
    });
  });

  // ─── extractRulesFor ───────────────────────────────────────────────────────

  describe('extractRulesFor Tests', () => {
    it('should initialise rulesDisplayData to empty array', () => {
      const field: any = { FieldID: 'f1' };
      const rawData: any = { Rules: [] };
      service.extractRulesFor(field, rawData);
      expect(field.rulesDisplayData).toEqual([]);
    });

    it('should not add ruleData when no rules contain the field', () => {
      const field: any = { FieldID: 'f1' };
      const rawData: any = { Rules: [{ FieldIDsAffected: 'f2,f3' }] };
      service.extractRulesFor(field, rawData);
      expect(field.rulesDisplayData.length).toBe(0);
    });

    it('should add ruleData when rule FieldIDsAffected contains field.FieldID', () => {
      spyOn(service, 'buildRule').and.returnValue(['<tr>content</tr>']);
      const field: any = { FieldID: 'f1' };
      const rawData: any = { Rules: [{ Active: true, FieldIDsAffected: 'f1,f2' }] };
      service.extractRulesFor(field, rawData);
      expect(field.rulesDisplayData.length).toBe(1);
      expect(field.rulesDisplayData[0].index).toBe(1);
      expect(field.rulesDisplayData[0].displayData).toEqual(['<tr>content</tr>']);
    });

    it('should increment ruleIndex for each matching rule', () => {
      spyOn(service, 'buildRule').and.returnValue([]);
      const field: any = { FieldID: 'f1' };
      const rawData: any = {
        Rules: [
          { Active: true, FieldIDsAffected: 'f1' },
          { Active: true, FieldIDsAffected: 'f1' },
        ],
      };
      service.extractRulesFor(field, rawData);
      expect(field.rulesDisplayData[0].index).toBe(1);
      expect(field.rulesDisplayData[1].index).toBe(2);
    });

    it('should not add ruleData when FieldIDsAffected is null/empty', () => {
      const field: any = { FieldID: 'f1' };
      const rawData: any = { Rules: [{ Active: true, FieldIDsAffected: null }, { Active: true, FieldIDsAffected: '' }] };
      service.extractRulesFor(field, rawData);
      expect(field.rulesDisplayData.length).toBe(0);
    });

    /**
     * AB#1769091. A deactivated rule never fires - every execution path in `RulesService` gates on
     * `Active` (`rules.service.ts:345`, `:350`, `:608`, `:624`, `:2929`). Describing one here made the
     * display disagree with the behaviour: it counted towards `hasRules`, so the `Show Field Rules`
     * tools-bar entry appeared for a form whose only rules were switched off, and the rule was listed in
     * the Field Rules modal as though it applied.
     */
    describe('deactivated rules', () => {
      it('should not add ruleData for a rule with Active false', () => {
        spyOn(service, 'buildRule').and.returnValue([]);
        const field: any = { FieldID: 'f1' };
        const rawData: any = { Rules: [{ Active: false, FieldIDsAffected: 'f1' }] };
        service.extractRulesFor(field, rawData);
        expect(field.rulesDisplayData.length).toBe(0);
      });

      /** `Active` is `?? false`-defaulted on load (`rules-tab.service.ts:455`), so absent means off. */
      it('should not add ruleData for a rule with no Active flag at all', () => {
        spyOn(service, 'buildRule').and.returnValue([]);
        const field: any = { FieldID: 'f1' };
        const rawData: any = { Rules: [{ FieldIDsAffected: 'f1' }] };
        service.extractRulesFor(field, rawData);
        expect(field.rulesDisplayData.length).toBe(0);
      });

      /** Mixed set: the index must number the *kept* rules, not their position in `Rules`. */
      it('should keep only the active rules and number them consecutively', () => {
        spyOn(service, 'buildRule').and.returnValue([]);
        const field: any = { FieldID: 'f1' };
        const rawData: any = {
          Rules: [
            { Active: false, FieldIDsAffected: 'f1' },
            { Active: true, FieldIDsAffected: 'f1' },
            { Active: false, FieldIDsAffected: 'f1' },
            { Active: true, FieldIDsAffected: 'f1' },
          ],
        };
        service.extractRulesFor(field, rawData);
        expect(field.rulesDisplayData.length).toBe(2);
        expect(field.rulesDisplayData[0].index).toBe(1);
        expect(field.rulesDisplayData[1].index).toBe(2);
      });

      /** The whole point: no active rules means nothing to latch the icon on. */
      it('should leave the field with no rules the icon could be shown for', () => {
        spyOn(service, 'buildRule').and.returnValue([]);
        const field: any = { FieldID: 'f1' };
        const rawData: any = { Rules: [{ Active: false, FieldIDsAffected: 'f1' }] };
        service.extractRulesFor(field, rawData);
        expect(service.checkFieldHasRules(field)).toBeFalse();
      });

      it('should skip a deactivated rule on a nested field too', () => {
        spyOn(service, 'buildRule').and.returnValue([]);
        const field: any = { FieldID: 'f1', Fields: [{ FieldID: 'f2' }] };
        const rawData: any = { Rules: [{ Active: false, FieldIDsAffected: 'f1,f2' }] };
        service.extractRulesFor(field, rawData);
        expect(field.rulesDisplayData.length).toBe(0);
        expect(field.Fields[0].rulesDisplayData.length).toBe(0);
      });
    });

    it('should recursively process nested Fields', () => {
      const extractSpy = spyOn(service, 'extractRulesFor').and.callThrough();
      const field: any = { FieldID: 'f1', Fields: [{ FieldID: 'f2' }] };
      const rawData: any = { Rules: [] };
      service.extractRulesFor(field, rawData);
      expect(extractSpy).toHaveBeenCalledTimes(2);
    });

    it('should not recurse when field has no nested Fields', () => {
      const extractSpy = spyOn(service, 'extractRulesFor').and.callThrough();
      const field: any = { FieldID: 'f1' };
      const rawData: any = { Rules: [] };
      service.extractRulesFor(field, rawData);
      expect(extractSpy).toHaveBeenCalledTimes(1);
    });
  });

  // ─── buildFieldNames ───────────────────────────────────────────────────────

  describe('buildFieldNames Tests', () => {
    it('Null test', () => {
      const buildFieldNamesSpy = spyOn(service, 'buildFieldNames');
      service.buildFieldNames(null);
      expect(buildFieldNamesSpy).toHaveBeenCalledTimes(1);
    });
    it('undefined test', () => {
      const buildFieldNamesSpy = spyOn(service, 'buildFieldNames');
      service.buildFieldNames(undefined);
      expect(buildFieldNamesSpy).toHaveBeenCalledTimes(1);
    });
    it('empty test', () => {
      const buildFieldNamesSpy = spyOn(service, 'buildFieldNames');
      service.buildFieldNames({});
      expect(buildFieldNamesSpy).toHaveBeenCalledTimes(1);
    });
    it('field with Fields null test', () => {
      const buildFieldNamesSpy = spyOn(service, 'buildFieldNames');
      service.buildFieldNames({ Fields: null });
      expect(buildFieldNamesSpy).toHaveBeenCalledTimes(1);
    });
    it('field with Fields undefined test', () => {
      const buildFieldNamesSpy = spyOn(service, 'buildFieldNames');
      service.buildFieldNames({ Fields: undefined });
      expect(buildFieldNamesSpy).toHaveBeenCalledTimes(1);
    });
    it('field with Fields empty test', () => {
      const buildFieldNamesSpy = spyOn(service, 'buildFieldNames').and.callThrough();
      service.buildFieldNames({ Fields: [] });
      expect(buildFieldNamesSpy).toHaveBeenCalledTimes(1);
    });
    it('field with Fields test — sets fieldNames and recurses', () => {
      const buildFieldNamesSpy = spyOn(service, 'buildFieldNames').and.callThrough();
      service.buildFieldNames({ Fields: [{ FieldID: '1', RuleDisplayName: 'One' }] });
      expect(buildFieldNamesSpy).toHaveBeenCalledTimes(2);
      expect(service.fieldNames.get('1')).toBe('One');
    });
    it('field with nested Fields test', () => {
      const field = { Fields: [{ FieldID: '1', RuleDisplayName: '1', Fields: [{ FieldID: '2', RuleDisplayName: '2' }] }] };
      const buildFieldNamesSpy = spyOn(service, 'buildFieldNames').and.callThrough();
      service.buildFieldNames(field);
      expect(buildFieldNamesSpy).toHaveBeenCalledTimes(3);
    });
  });

  // ─── getFieldNames ─────────────────────────────────────────────────────────

  describe('getFieldNames Tests', () => {
    it('null test', () => {
      expect(service.getFieldNames(null, null, null)).toEqual('<span class="default-bold-text">??? Field name not found</span>');
    });
    it('undefined test', () => {
      expect(service.getFieldNames(undefined, undefined, undefined)).toEqual('<span class="default-bold-text">??? Field name not found</span>');
    });
    it('ruleIndex 0 — skips map update', () => {
      expect(service.getFieldNames(undefined, 0, undefined)).toEqual('<span class="default-bold-text">??? Field name not found</span>');
    });
    it('ruleIndex 1 fieldId undefined — skips map update', () => {
      expect(service.getFieldNames(undefined, 1, undefined)).toEqual('<span class="default-bold-text">??? Field name not found</span>');
    });
    it('ruleIndex 1 isAction default', () => {
      expect(service.getFieldNames(undefined, 1)).toEqual('<span class="default-bold-text">??? Field name not found</span>');
    });
    it('ruleIndex 1 isAction true with undefined fieldId', () => {
      expect(service.getFieldNames(undefined, 1, true)).toEqual('<span class="default-bold-text">??? Field name not found</span>');
    });
    it('empty fieldId with ruleIndex 1 isAction true', () => {
      expect(service.getFieldNames('', 1, true)).toEqual('<span class="default-bold-text">??? Field name not found</span>');
    });
    it('fieldInRulesAction already has fieldId — uses has branch (isAction true)', () => {
      service.fieldInRulesAction.set('1', ',1,');
      service.fieldNames.set('1', 'name');
      expect(service.getFieldNames('1', 1, true)).toEqual('<span class="default-bold-text">name</span>');
    });
    it('fieldInRulesCondition already has fieldId — fieldName with trailing colon stripped', () => {
      service.fieldInRulesCondition.set('1', ',1,');
      service.fieldNames.set('1', 'name:');
      expect(service.getFieldNames('1', 1, false)).toEqual('<span class="default-bold-text">name</span>');
    });
    it('fieldNames has fieldId — condition else branch (isAction false)', () => {
      service.fieldNames.set('1', 'name');
      expect(service.getFieldNames('1', 1, false)).toEqual('<span class="default-bold-text">name</span>');
    });
    it('isAction false — adds new entry to fieldInRulesCondition', () => {
      service.fieldNames.set('f1', 'FieldOne');
      service.getFieldNames('f1', 2, false);
      expect(service.fieldInRulesCondition.has('f1')).toBeTrue();
      expect(service.fieldInRulesConditionDisplay.has('f1')).toBeTrue();
    });
    it('isAction true — adds new entry to fieldInRulesAction', () => {
      service.fieldNames.set('f1', 'FieldOne');
      service.getFieldNames('f1', 2, true);
      expect(service.fieldInRulesAction.has('f1')).toBeTrue();
      expect(service.fieldInRulesActionDisplay.has('f1')).toBeTrue();
    });
  });

  // ─── getAppVarName ─────────────────────────────────────────────────────────

  describe('getAppVarName Tests', () => {
    it('null test — returns ??? and does not call fieldInMultRulesCheck', () => {
      const fieldInMultRulesCheckSpy = spyOn(service, 'fieldInMultRulesCheck').and.callFake(() => {});
      expect(service.getAppVarName(null, null, null, null)).toEqual('<span class="default-bold-text">???</span>');
      expect(fieldInMultRulesCheckSpy).toHaveBeenCalledTimes(0);
    });
    it('undefined test — returns ??? and does not call fieldInMultRulesCheck', () => {
      const fieldInMultRulesCheckSpy = spyOn(service, 'fieldInMultRulesCheck').and.callFake(() => {});
      expect(service.getAppVarName(undefined, undefined, undefined, undefined)).toEqual('<span class="default-bold-text">???</span>');
      expect(fieldInMultRulesCheckSpy).toHaveBeenCalledTimes(0);
    });
    it('appVarId found — returns name span, skips fieldInMultRulesCheck', () => {
      service.appVarNames.set('1', '1');
      const fieldInMultRulesCheckSpy = spyOn(service, 'fieldInMultRulesCheck').and.callFake(() => {});
      expect(service.getAppVarName(1, undefined, undefined, undefined)).toEqual('<span class="default-bold-text">1</span>');
      expect(fieldInMultRulesCheckSpy).toHaveBeenCalledTimes(0);
    });
    it('appVarId found with valid ruleIndex and fieldId — calls fieldInMultRulesCheck', () => {
      service.appVarNames.set('1', '1');
      const fieldInMultRulesCheckSpy = spyOn(service, 'fieldInMultRulesCheck').and.callFake(() => {});
      service.getAppVarName(1, {}, '1', 1);
      expect(fieldInMultRulesCheckSpy).toHaveBeenCalledTimes(1);
    });
    it('ruleIndex is 0 (falsy) — skips fieldInMultRulesCheck', () => {
      service.appVarNames.set('1', '1');
      const fieldInMultRulesCheckSpy = spyOn(service, 'fieldInMultRulesCheck').and.callFake(() => {});
      service.getAppVarName(1, {}, '1', 0);
      expect(fieldInMultRulesCheckSpy).toHaveBeenCalledTimes(0);
    });
  });

  // ─── fieldInMultRulesCheck ─────────────────────────────────────────────────

  describe('fieldInMultRulesCheck Tests', () => {
    it('null fieldId and ruleIndex — skips all checks', () => {
      const fieldInRulesActionSpy = spyOn(service.fieldInRulesAction, 'has').and.callThrough();
      const fieldInRulesSpy = spyOn(service.fieldInRules, 'has').and.callThrough();
      service.fieldInMultRulesCheck(null, null, null);
      expect(fieldInRulesActionSpy).not.toHaveBeenCalled();
      expect(fieldInRulesSpy).not.toHaveBeenCalled();
    });
    it('undefined — skips all checks', () => {
      const fieldInRulesActionSpy = spyOn(service.fieldInRulesAction, 'has').and.callThrough();
      service.fieldInMultRulesCheck(undefined, undefined, null);
      expect(fieldInRulesActionSpy).not.toHaveBeenCalled();
    });
    it('fieldId only, no ruleIndex — skips checks', () => {
      service.fieldInMultRulesCheck('1', null, null);
      expect(service.fieldInRules.size).toBe(0);
    });
    it('ruleIndex only, no fieldId — skips checks', () => {
      service.fieldInMultRulesCheck(null, 1, null);
      expect(service.fieldInRules.size).toBe(0);
    });
    it('isAction default — sets fieldInRules entry', () => {
      const fieldInRulesSpy1 = spyOn(service.fieldInRules, 'set').and.callThrough();
      service.fieldInMultRulesCheck('1', 1);
      expect(fieldInRulesSpy1).toHaveBeenCalledTimes(1);
    });
    it('isAction default — existing empty fieldInRules entry gets appended', () => {
      service.fieldInRules.set('1', '');
      const fieldInRulesSpy = spyOn(service.fieldInRules, 'has').and.callThrough();
      const fieldInRulesSpy1 = spyOn(service.fieldInRules, 'set');
      service.fieldInMultRulesCheck('1', 1);
      expect(fieldInRulesSpy).toHaveBeenCalledTimes(1);
      expect(fieldInRulesSpy1).not.toHaveBeenCalled();
    });
    it('isAction default — existing fieldInRules containing key skips update', () => {
      service.fieldInRules.set('1', ',1,');
      const fieldInRulesSpy1 = spyOn(service.fieldInRules, 'set').and.callThrough();
      service.fieldInMultRulesCheck('1', 1);
      expect(fieldInRulesSpy1).not.toHaveBeenCalled();
    });
    it('isAction true — sets new fieldInRulesAction entry', () => {
      const fieldInRulesActionSpy1 = spyOn(service.fieldInRulesAction, 'set').and.callThrough();
      service.fieldInMultRulesCheck('1', 1, true);
      expect(fieldInRulesActionSpy1).toHaveBeenCalledTimes(1);
    });
    it('isAction true — existing empty fieldInRulesAction gets appended', () => {
      service.fieldInRulesAction.set('1', '');
      const fieldInRulesActionSpy1 = spyOn(service.fieldInRulesAction, 'set').and.callThrough();
      service.fieldInMultRulesCheck('1', 1, true);
      expect(fieldInRulesActionSpy1).not.toHaveBeenCalled();
    });
    it('isAction true — existing fieldInRulesAction containing key skips update', () => {
      service.fieldInRulesAction.set('1', ',1,');
      const fieldInRulesActionSpy1 = spyOn(service.fieldInRulesAction, 'set').and.callThrough();
      service.fieldInMultRulesCheck('1', 1, true);
      expect(fieldInRulesActionSpy1).not.toHaveBeenCalled();
    });
  });

  // ─── buildRule ─────────────────────────────────────────────────────────────

  describe('buildRule Tests', () => {
    it('null test', () => {
      expect(service.buildRule(null, null, null).length).toEqual(0);
    });
    it('undefined test', () => {
      expect(service.buildRule(undefined, undefined, undefined).length).toEqual(0);
    });
    it('valid args — pushes opening tag, action, condition, closing tag', () => {
      spyOn(service, 'buildRuleAction').and.returnValue([]);
      spyOn(service, 'buildRuleIfCondition').and.returnValue([]);
      const result = service.buildRule({} as any, '2', 3);
      expect(result.length).toEqual(2);
    });
    it('null OnLoadBehavior — does not push DoNotRun message', () => {
      spyOn(service, 'buildRuleAction').and.returnValue([]);
      spyOn(service, 'buildRuleIfCondition').and.returnValue([]);
      const result = service.buildRule({ OnLoadBehavior: null } as any, '2', 3);
      expect(result.length).toEqual(2);
    });
    it('OnLoadBehavior DoNotRun — pushes extra DoNotRun message', () => {
      spyOn(service, 'buildRuleAction').and.returnValue([]);
      spyOn(service, 'buildRuleIfCondition').and.returnValue([]);
      const result = service.buildRule({ OnLoadBehavior: RuleOnLoadBehavior.DoNotRun } as any, '2', 3);
      expect(result.length).toEqual(3);
      expect(result[1]).toContain('only run when the grid cell changes');
    });
  });

  // ─── buildRuleAction ───────────────────────────────────────────────────────

  describe('buildRuleAction Tests', () => {
    it('null test', () => {
      expect(service.buildRuleAction(null, null, null).length).toEqual(0);
    });
    it('undefined test', () => {
      expect(service.buildRuleAction(undefined, undefined, undefined).length).toEqual(0);
    });
    it('rule with no Actions array', () => {
      expect(service.buildRuleAction({} as any, 'f1', 1).length).toEqual(0);
    });
    it('rule with empty Actions array', () => {
      expect(service.buildRuleAction({ Actions: [] } as any, 'f1', 1).length).toEqual(0);
    });
    it('rule with null Actions[0]', () => {
      expect(service.buildRuleAction({ Actions: [null] } as any, 'f1', 1).length).toEqual(0);
    });

    it('Warning action — pushes warning text and message', () => {
      spyOn(service, 'ruleEventType').and.returnValue([]);
      const rule: any = { Actions: [{ Action: RuleAction.Warning, Message: 'Caution!' }] };
      const result = service.buildRuleAction(rule, 'f1', 1);
      expect(result).toContain('A warning message will be displayed: ');
      expect(result).toContain('Caution!');
      expect(result).toContain('if any of the listed criteria are met:');
    });

    it('PreventSave action — pushes prevent-save text and message', () => {
      spyOn(service, 'ruleEventType').and.returnValue([]);
      const rule: any = { Actions: [{ Action: RuleAction.PreventSave, Message: 'Cannot save!' }] };
      const result = service.buildRuleAction(rule, 'f1', 1);
      expect(result).toContain('The save will be prevented and an error message will be displayed: ');
      expect(result).toContain('Cannot save!');
    });

    it('default action — single field — builds name without "and" prefix', () => {
      spyOn(service, 'getFieldNames').and.returnValue('<span>FieldOne</span>');
      spyOn(service, 'buildFromRuleAction').and.returnValue(['will be disabled ']);
      spyOn(service, 'ruleEventType').and.returnValue([]);
      const rule: any = { Actions: [{ Action: RuleAction.Disable }] };
      const result = service.buildRuleAction(rule, 'f1', 1);
      expect(result.join('')).toContain('FieldOne');
    });

    it('default action — with ApplicationVariableOIDs — processes app var fields', () => {
      spyOn(service, 'getFieldNames').and.returnValue('<span>F1</span>');
      spyOn(service, 'getAppVarName').and.returnValue('<span>AppVar</span>');
      spyOn(service, 'buildFromRuleAction').and.returnValue([]);
      spyOn(service, 'ruleEventType').and.returnValue([]);
      const rule: any = { Actions: [{ Action: RuleAction.Disable, ApplicationVariableOIDs: [101] }] };
      const result = service.buildRuleAction(rule, 'f1', 1);
      expect(result.join('')).toContain('AppVar');
    });

    it('default action — two fields — last field gets " and " prefix', () => {
      let callIndex = 0;
      spyOn(service, 'getFieldNames').and.callFake(() => `<span>F${++callIndex}</span>`);
      spyOn(service, 'getAppVarName').and.returnValue('<span>AppVar1</span>');
      spyOn(service, 'buildFromRuleAction').and.returnValue([]);
      spyOn(service, 'ruleEventType').and.returnValue([]);
      const rule: any = { Actions: [{ Action: RuleAction.Disable, ApplicationVariableOIDs: [101] }] };
      const combined = service.buildRuleAction(rule, 'f1', 1).join('');
      expect(combined).toContain(' and ');
    });

    it('ruleEventType result is included in output', () => {
      spyOn(service, 'getFieldNames').and.returnValue('<span>F</span>');
      spyOn(service, 'buildFromRuleAction').and.returnValue([]);
      spyOn(service, 'ruleEventType').and.returnValue([' upon load or change ']);
      const rule: any = { Actions: [{ Action: RuleAction.Disable }] };
      const result = service.buildRuleAction(rule, 'f1', 1);
      expect(result).toContain(' upon load or change ');
    });
  });

  // ─── buildFromRuleAction ───────────────────────────────────────────────────

  describe('buildFromRuleAction Tests', () => {
    it('null test', () => {
      expect(service.buildFromRuleAction(null, null, null, null).length).toEqual(0);
    });
    it('undefined test', () => {
      expect(service.buildFromRuleAction(undefined, undefined, undefined, undefined).length).toEqual(0);
    });

    it('Delete action', () => {
      const result = service.buildFromRuleAction({ Action: 'Delete' } as any, {} as any, 'f1', 1);
      expect(result[0]).toBe('will be deleted ');
    });
    it('Disable action', () => {
      const result = service.buildFromRuleAction({ Action: RuleAction.Disable } as any, {} as any, 'f1', 1);
      expect(result[0]).toBe('will be disabled ');
    });
    it('DisableAndDelete action', () => {
      const result = service.buildFromRuleAction({ Action: RuleAction.DisableAndDelete } as any, {} as any, 'f1', 1);
      expect(result[0]).toBe('will be disabled and deleted ');
    });
    it('Enable action', () => {
      const result = service.buildFromRuleAction({ Action: RuleAction.Enable } as any, {} as any, 'f1', 1);
      expect(result[0]).toBe('will be enabled ');
    });
    it('Invisible action', () => {
      const result = service.buildFromRuleAction({ Action: RuleAction.Invisible } as any, {} as any, 'f1', 1);
      expect(result[0]).toBe('will be made invisible ');
    });
    it('InvisibleAndDelete action', () => {
      const result = service.buildFromRuleAction({ Action: RuleAction.InvisibleAndDelete } as any, {} as any, 'f1', 1);
      expect(result[0]).toBe('will be made invisible and deleted ');
    });
    it('Visible action', () => {
      const result = service.buildFromRuleAction({ Action: RuleAction.Visible } as any, {} as any, 'f1', 1);
      expect(result[0]).toBe('will be made visible ');
    });
    it('Mandatory action', () => {
      const result = service.buildFromRuleAction({ Action: RuleAction.Mandatory } as any, {} as any, 'f1', 1);
      expect(result[0]).toBe('will be made mandatory ');
    });
    it('NotMandatory action', () => {
      const result = service.buildFromRuleAction({ Action: RuleAction.NotMandatory } as any, {} as any, 'f1', 1);
      expect(result[0]).toBe('will be made not mandatory ');
    });

    it('SetValue with Value Y maps to "Yes"', () => {
      const result = service.buildFromRuleAction({ Action: RuleAction.SetValue, Value: 'Y' } as any, {} as any, 'f1', 1);
      expect(result[0]).toContain('Yes');
    });
    it('SetValue with Value N maps to "No"', () => {
      const result = service.buildFromRuleAction({ Action: RuleAction.SetValue, Value: 'N' } as any, {} as any, 'f1', 1);
      expect(result[0]).toContain('No');
    });
    it('SetValue with Value NA maps to "N/A"', () => {
      const result = service.buildFromRuleAction({ Action: RuleAction.SetValue, Value: 'NA' } as any, {} as any, 'f1', 1);
      expect(result[0]).toContain('N/A');
    });
    it('SetValue with Value U maps to "Unknown"', () => {
      const result = service.buildFromRuleAction({ Action: RuleAction.SetValue, Value: 'U' } as any, {} as any, 'f1', 1);
      expect(result[0]).toContain('Unknown');
    });
    it('SetValue with DictionaryTerm.Name', () => {
      const result = service.buildFromRuleAction(
        { Action: RuleAction.SetValue, DictionaryTerm: { Name: 'TestTerm' } } as any,
        {} as any, 'f1', 1
      );
      expect(result[0]).toContain('TestTerm');
    });
    it('SetValue with no Value or DictionaryTerm — sets empty value', () => {
      const result = service.buildFromRuleAction({ Action: RuleAction.SetValue } as any, {} as any, 'f1', 1);
      expect(result[0]).toContain('will be set to the value');
    });

    it('ComputeElapsedDate — delegates to ruleActionComputeElapsed', () => {
      const computeSpy = spyOn(service, 'ruleActionComputeElapsed').and.returnValue(['elapsed']);
      service.buildFromRuleAction({ Action: RuleAction.ComputeElapsedDate } as any, {} as any, 'f1', 1);
      expect(computeSpy).toHaveBeenCalled();
    });
    it('ComputeElapsedTime — delegates to ruleActionComputeElapsed', () => {
      const computeSpy = spyOn(service, 'ruleActionComputeElapsed').and.returnValue(['elapsed']);
      service.buildFromRuleAction({ Action: RuleAction.ComputeElapsedTime } as any, {} as any, 'f1', 1);
      expect(computeSpy).toHaveBeenCalled();
    });
    it('ComputeElapsedCombo — delegates to ruleActionComputeElapsed', () => {
      const computeSpy = spyOn(service, 'ruleActionComputeElapsed').and.returnValue(['elapsed']);
      service.buildFromRuleAction({ Action: RuleAction.ComputeElapsedCombo } as any, {} as any, 'f1', 1);
      expect(computeSpy).toHaveBeenCalled();
    });
    it('ComputeCategorical — delegates to ruleActionComputeCategorical', () => {
      const computeSpy = spyOn(service, 'ruleActionComputeCategorical').and.returnValue(['categorical']);
      service.buildFromRuleAction({ Action: RuleAction.ComputeCategorical } as any, {} as any, 'f1', 1);
      expect(computeSpy).toHaveBeenCalled();
    });
    it('ComputeComputed — delegates to ruleActionComputeComputed', () => {
      const computeSpy = spyOn(service, 'ruleActionComputeComputed').and.returnValue(['computed']);
      service.buildFromRuleAction({ Action: RuleAction.ComputeComputed } as any, {} as any, 'f1', 1);
      expect(computeSpy).toHaveBeenCalled();
    });
  });

  // ─── ruleActionComputeElapsed ──────────────────────────────────────────────

  describe('ruleActionComputeElapsed Tests', () => {
    it('null test', () => {
      expect(service.ruleActionComputeElapsed(null, null, null, null).length).toEqual(0);
    });
    it('undefined test', () => {
      expect(service.ruleActionComputeElapsed(undefined, undefined, undefined, undefined).length).toEqual(0);
    });

    it('ComputeElapsedDate — prefixes with "is an elapsed date field"', () => {
      spyOn(service, 'getFieldNames').and.returnValue('<span>Start</span>');
      const result = service.ruleActionComputeElapsed(
        { Action: RuleAction.ComputeElapsedDate, StartFieldID: 'sf1' } as any, {} as any, 'f1', 1
      );
      expect(result[0]).toContain('is an elapsed date field');
    });
    it('ComputeElapsedTime — prefixes with "is an elapsed time field"', () => {
      spyOn(service, 'getFieldNames').and.returnValue('<span>Start</span>');
      const result = service.ruleActionComputeElapsed(
        { Action: RuleAction.ComputeElapsedTime, StartFieldID: 'sf1' } as any, {} as any, 'f1', 1
      );
      expect(result[0]).toContain('is an elapsed time field');
    });
    it('ComputeElapsedCombo — prefixes with "is an elapsed combined date/time field"', () => {
      spyOn(service, 'getFieldNames').and.returnValue('<span>Start</span>');
      const result = service.ruleActionComputeElapsed(
        { Action: RuleAction.ComputeElapsedCombo, StartFieldID: 'sf1' } as any, {} as any, 'f1', 1
      );
      expect(result[0]).toContain('is an elapsed combined date/time field');
    });

    it('uses StartAppVarOID when present', () => {
      const getAppVarSpy = spyOn(service, 'getAppVarName').and.returnValue('<span>StartVar</span>');
      service.ruleActionComputeElapsed(
        { Action: RuleAction.ComputeElapsedDate, StartAppVarOID: 10 } as any, {} as any, 'f1', 1
      );
      expect(getAppVarSpy).toHaveBeenCalled();
    });
    it('uses StartFieldID when StartAppVarOID absent', () => {
      const getFieldSpy = spyOn(service, 'getFieldNames').and.returnValue('<span>StartField</span>');
      service.ruleActionComputeElapsed(
        { Action: RuleAction.ComputeElapsedDate, StartFieldID: 'sf1' } as any, {} as any, 'f1', 1
      );
      expect(getFieldSpy).toHaveBeenCalledWith('sf1', 1, true);
    });
    it('uses EndAppVarOID when present', () => {
      const getAppVarSpy = spyOn(service, 'getAppVarName').and.returnValue('<span>EndVar</span>');
      service.ruleActionComputeElapsed(
        { Action: RuleAction.ComputeElapsedDate, StartFieldID: 'sf1', EndAppVarOID: 20 } as any, {} as any, 'f1', 1
      );
      expect(getAppVarSpy).toHaveBeenCalled();
    });
    it('uses EndFieldID when EndAppVarOID absent', () => {
      const getFieldSpy = spyOn(service, 'getFieldNames').and.returnValue('<span>Field</span>');
      service.ruleActionComputeElapsed(
        { Action: RuleAction.ComputeElapsedDate, StartFieldID: 'sf1', EndFieldID: 'ef1' } as any, {} as any, 'f1', 1
      );
      expect(getFieldSpy).toHaveBeenCalledWith('ef1', 1, true);
    });
    it('no EndAppVarOID or EndFieldID — "End = " appended without value', () => {
      spyOn(service, 'getFieldNames').and.returnValue('');
      const result = service.ruleActionComputeElapsed(
        { Action: RuleAction.ComputeElapsedDate, StartFieldID: 'sf1' } as any, {} as any, 'f1', 1
      );
      expect(result[0]).toContain('and End = ');
    });
  });

  // ─── ruleActionComputeCategorical ──────────────────────────────────────────

  describe('ruleActionComputeCategorical Tests', () => {
    it('null test', () => {
      expect(service.ruleActionComputeCategorical(null, null, null, null).length).toEqual(0);
    });
    it('undefined test', () => {
      expect(service.ruleActionComputeCategorical(undefined, undefined, undefined, undefined).length).toEqual(0);
    });
    it('uses CategoricalSourceAppVarOID when present', () => {
      const getAppVarSpy = spyOn(service, 'getAppVarName').and.returnValue('<span>SrcVar</span>');
      service.ruleActionComputeCategorical(
        { Action: RuleAction.ComputeCategorical, CategoricalSourceAppVarOID: 5 } as any, {} as any, 'f1', 1
      );
      expect(getAppVarSpy).toHaveBeenCalled();
    });
    it('uses CategoricalSourceFieldID when CategoricalSourceAppVarOID absent', () => {
      const getFieldSpy = spyOn(service, 'getFieldNames').and.returnValue('<span>SrcField</span>');
      service.ruleActionComputeCategorical(
        { Action: RuleAction.ComputeCategorical, CategoricalSourceFieldID: 'cf1' } as any, {} as any, 'f1', 1
      );
      expect(getFieldSpy).toHaveBeenCalledWith('cf1', 1, true);
    });
    it('no source — returns base string without appended name', () => {
      const result = service.ruleActionComputeCategorical(
        { Action: RuleAction.ComputeCategorical } as any, {} as any, 'f1', 1
      );
      expect(result[0]).toContain('is a categorical field');
    });
  });

  // ─── ruleActionComputeComputed ─────────────────────────────────────────────

  describe('ruleActionComputeComputed Tests', () => {
    it('null test', () => {
      expect(service.ruleActionComputeComputed(null, null, null, null).length).toEqual(0);
    });
    it('undefined test', () => {
      expect(service.ruleActionComputeComputed(undefined, undefined, undefined, undefined).length).toEqual(0);
    });
    it('no ComputedFields — just pushes lineBreak', () => {
      const result = service.ruleActionComputeComputed({} as any, {} as any, 'f1', 1);
      expect(result.length).toBe(1);
      expect(result[0]).toBe(service.lineBreak);
    });
    it('ComputedField with AppVarOID > 0 — calls getAppVarName', () => {
      const getAppVarSpy = spyOn(service, 'getAppVarName').and.returnValue('<span>Var</span>');
      service.ruleActionComputeComputed(
        { ComputedFields: [{ AppVarOID: 5 }] } as any, {} as any, 'f1', 1
      );
      expect(getAppVarSpy).toHaveBeenCalled();
    });
    it('ComputedField with FieldID — calls getFieldNames', () => {
      const getFieldSpy = spyOn(service, 'getFieldNames').and.returnValue('<span>CField</span>');
      service.ruleActionComputeComputed(
        { ComputedFields: [{ FieldID: 'cf1' }] } as any, {} as any, 'f1', 1
      );
      expect(getFieldSpy).toHaveBeenCalledWith('cf1', 1, true);
    });
    it('ComputedField with Weight — appends Weight text', () => {
      spyOn(service, 'getFieldNames').and.returnValue('<span>F</span>');
      const result = service.ruleActionComputeComputed(
        { ComputedFields: [{ FieldID: 'cf1', Weight: 3 }] } as any, {} as any, 'f1', 1
      );
      expect(result.join('')).toContain('Weight = 3');
    });
    it('ComputedField that is falsy — skips push', () => {
      const result = service.ruleActionComputeComputed(
        { ComputedFields: [null] } as any, {} as any, 'f1', 1
      );
      expect(result.length).toBe(1); // only lineBreak
    });
  });

  // ─── ruleEventType ─────────────────────────────────────────────────────────

  describe('ruleEventType Tests', () => {
    it('null test', () => {
      expect(service.ruleEventType(null).length).toEqual(0);
    });
    it('undefined test', () => {
      expect(service.ruleEventType(undefined).length).toEqual(0);
    });
    it('no EventType — returns empty array', () => {
      expect(service.ruleEventType({} as any).length).toEqual(0);
    });
    it('OnLoadChange — returns "upon load or change"', () => {
      const result = service.ruleEventType({ EventType: RuleEvent.OnLoadChange } as any);
      expect(result[0]).toContain('upon load or change');
    });
    it('OnSave — returns "upon save"', () => {
      const result = service.ruleEventType({ EventType: RuleEvent.OnSave } as any);
      expect(result[0]).toContain('upon save');
    });
    it('unmatched event type — returns empty array', () => {
      const result = service.ruleEventType({ EventType: 'UnknownEvent' } as any);
      expect(result.length).toBe(0);
    });
  });

  // ─── buildRuleIfCondition ──────────────────────────────────────────────────

  describe('buildRuleIfCondition Tests', () => {
    it('null test', () => {
      expect(service.buildRuleIfCondition(null, null, null).length).toEqual(0);
    });
    it('undefined test', () => {
      expect(service.buildRuleIfCondition(undefined, undefined, undefined).length).toEqual(0);
    });
    it('rule with no RootCondition — returns alwaysApplied', () => {
      const result = service.buildRuleIfCondition({} as any, 'f1', 1);
      expect(result[0]).toBe('This rule will always be applied');
    });
    it('rule with RootCondition but no Conditions — returns alwaysApplied', () => {
      const result = service.buildRuleIfCondition({ RootCondition: {} } as any, 'f1', 1);
      expect(result[0]).toBe('This rule will always be applied');
    });
    it('rule with RootCondition.Conditions — pushes "If " and delegates to buildRuleCondition', () => {
      spyOn(service, 'buildRuleCondition').and.returnValue(['<condition>']);
      const rule: any = { RootCondition: { Conditions: [{}] } };
      const result = service.buildRuleIfCondition(rule, 'f1', 1);
      expect(result[0]).toBe('If ');
      expect(result[1]).toBe('<condition>');
    });
    it('rule with RootCondition.Conditions producing non-empty array — does NOT push alwaysApplied', () => {
      spyOn(service, 'buildRuleCondition').and.returnValue(['<condition>']);
      const rule: any = { RootCondition: { Conditions: [{}] } };
      const result = service.buildRuleIfCondition(rule, 'f1', 1);
      expect(result).not.toContain('This rule will always be applied');
    });
  });

  // ─── buildRuleCondition ────────────────────────────────────────────────────

  describe('buildRuleCondition Tests', () => {
    it('null test — returns "(True)"', () => {
      expect(service.buildRuleCondition(null, null, null, null, null, null).length).toEqual(1);
    });
    it('undefined test — returns "(True)"', () => {
      expect(service.buildRuleCondition(undefined, undefined, undefined, undefined, undefined, undefined).length).toEqual(1);
    });
    it('ruleCondition empty — no Operator', () => {
      expect(service.buildRuleCondition({} as any, undefined, undefined, undefined, undefined, undefined).length).toEqual(0);
    });
    it('level 0 — no lineSpacer added', () => {
      expect(service.buildRuleCondition({} as any, undefined, undefined, undefined, undefined, 0).length).toEqual(0);
    });
    it('level 2 — no lineSpacer added', () => {
      expect(service.buildRuleCondition({} as any, undefined, undefined, undefined, undefined, 2).length).toEqual(0);
    });
    it('level 1 — lineSpacer pushed', () => {
      const result = service.buildRuleCondition({} as any, undefined, undefined, undefined, undefined, 1);
      expect(result.length).toEqual(1);
      expect(result[0]).toBe(service.lineSpacer);
    });
    it('Operator null at level 1 — only lineSpacer', () => {
      expect(service.buildRuleCondition({ Operator: null } as any, undefined, undefined, undefined, undefined, 1).length).toEqual(1);
    });
    it('Group Operator with no Conditions — only lineSpacer at level 1', () => {
      const result = service.buildRuleCondition({ Operator: RuleOperator.Group } as any, undefined, undefined, undefined, undefined, 1);
      expect(result.length).toEqual(1);
    });
    it('non-Group Operator None — pushes operator string and lineSpacer at level 1', () => {
      const result = service.buildRuleCondition({ Operator: RuleOperator.None } as any, undefined, undefined, undefined, undefined, 1);
      expect(result.length).toEqual(2);
    });
    it('Equal Operator — pushes "has a value of" text', () => {
      const result = service.buildRuleCondition({ Operator: RuleOperator.Equal } as any, undefined, undefined, undefined, undefined, 1);
      expect(result.join('')).toContain('has a value of');
    });
    it('GreaterThan Operator', () => {
      const result = service.buildRuleCondition({ Operator: RuleOperator.GreaterThan } as any, undefined, undefined, undefined, undefined, 1);
      expect(result.join('')).toContain('is greater than');
    });
    it('GreaterThanOrEqual Operator', () => {
      const result = service.buildRuleCondition({ Operator: RuleOperator.GreaterThanOrEqual } as any, undefined, undefined, undefined, undefined, 1);
      expect(result.join('')).toContain('is greater than or equal to');
    });
    it('HasAnyValue Operator', () => {
      const result = service.buildRuleCondition({ Operator: RuleOperator.HasAnyValue } as any, undefined, undefined, undefined, undefined, 1);
      expect(result.join('')).toContain('has any value');
    });
    it('HasNoValue Operator', () => {
      const result = service.buildRuleCondition({ Operator: RuleOperator.HasNoValue } as any, undefined, undefined, undefined, undefined, 1);
      expect(result.join('')).toContain('has no value');
    });
    it('LessThan Operator', () => {
      const result = service.buildRuleCondition({ Operator: RuleOperator.LessThan } as any, undefined, undefined, undefined, undefined, 1);
      expect(result.join('')).toContain('is less than');
    });
    it('LessThanOrEqual Operator', () => {
      const result = service.buildRuleCondition({ Operator: RuleOperator.LessThanOrEqual } as any, undefined, undefined, undefined, undefined, 1);
      expect(result.join('')).toContain('is less than or equal to');
    });
    it('NotEqual Operator', () => {
      const result = service.buildRuleCondition({ Operator: RuleOperator.NotEqual } as any, undefined, undefined, undefined, undefined, 1);
      expect(result.join('')).toContain('is not equal to');
    });
    it('InList Operator', () => {
      const result = service.buildRuleCondition({ Operator: RuleOperator.InList } as any, undefined, undefined, undefined, undefined, 1);
      expect(result.join('')).toContain('has value(s) of');
    });
    it('NotInList Operator', () => {
      const result = service.buildRuleCondition({ Operator: RuleOperator.NotInList } as any, undefined, undefined, undefined, undefined, 1);
      expect(result.join('')).toContain('does not have value(s) of');
    });

    it('FieldID on condition — calls getFieldNames', () => {
      spyOn(service, 'getFieldNames').and.returnValue('<span>F</span>');
      const result = service.buildRuleCondition(
        { Operator: RuleOperator.Equal, FieldID: 'f1' } as any, {} as any, 'f1', 1, false, 0
      );
      expect(result).toContain('<span>F</span>');
    });

    it('ApplicationVariableOID > 0 on condition — calls getAppVarName', () => {
      spyOn(service, 'getAppVarName').and.returnValue('<span>Var</span>');
      const result = service.buildRuleCondition(
        { Operator: RuleOperator.Equal, ApplicationVariableOID: 5 } as any, {} as any, 'f1', 1, false, 0
      );
      expect(result).toContain('<span>Var</span>');
    });

    it('Values with FieldID — calls getFieldNames for value', () => {
      spyOn(service, 'getFieldNames').and.returnValue('<span>ValField</span>');
      const result = service.buildRuleCondition(
        { Operator: RuleOperator.Equal, Values: [{ FieldID: 'vf1' }] } as any, {} as any, 'f1', 1, false, 0
      );
      expect(result.join('')).toContain('ValField');
    });

    it('Values with ApplicationVariableOID > 0 — calls getAppVarName for value', () => {
      spyOn(service, 'getAppVarName').and.returnValue('<span>ValVar</span>');
      const result = service.buildRuleCondition(
        { Operator: RuleOperator.Equal, Values: [{ ApplicationVariableOID: 7 }] } as any, {} as any, 'f1', 1, false, 0
      );
      expect(result.join('')).toContain('ValVar');
    });

    it('Values with UserEntered Y — shows "Yes"', () => {
      const result = service.buildRuleCondition(
        { Operator: RuleOperator.Equal, Values: [{ UserEntered: 'Y' }] } as any, {} as any, 'f1', 1, false, 0
      );
      expect(result.join('')).toContain('Yes');
    });
    it('Values with UserEntered N — shows "No"', () => {
      const result = service.buildRuleCondition(
        { Operator: RuleOperator.Equal, Values: [{ UserEntered: 'N' }] } as any, {} as any, 'f1', 1, false, 0
      );
      expect(result.join('')).toContain('No');
    });
    it('Values with UserEntered NA — shows "N/A"', () => {
      const result = service.buildRuleCondition(
        { Operator: RuleOperator.Equal, Values: [{ UserEntered: 'NA' }] } as any, {} as any, 'f1', 1, false, 0
      );
      expect(result.join('')).toContain('N/A');
    });
    it('Values with UserEntered U — shows "Unknown"', () => {
      const result = service.buildRuleCondition(
        { Operator: RuleOperator.Equal, Values: [{ UserEntered: 'U' }] } as any, {} as any, 'f1', 1, false, 0
      );
      expect(result.join('')).toContain('Unknown');
    });
    it('Values with other UserEntered — shows as-is', () => {
      const result = service.buildRuleCondition(
        { Operator: RuleOperator.Equal, Values: [{ UserEntered: 'CustomVal' }] } as any, {} as any, 'f1', 1, false, 0
      );
      expect(result.join('')).toContain('CustomVal');
    });
    it('Values with blank UserEntered — shows "<blank>"', () => {
      const result = service.buildRuleCondition(
        { Operator: RuleOperator.Equal, Values: [{ UserEntered: '   ' }] } as any, {} as any, 'f1', 1, false, 0
      );
      expect(result.join('')).toContain('<blank>');
    });
    it('Values with DictionaryTerm.Name — shows dict name', () => {
      const result = service.buildRuleCondition(
        { Operator: RuleOperator.Equal, Values: [{ DictionaryTerm: { Name: 'DictEntry' } }] } as any, {} as any, 'f1', 1, false, 0
      );
      expect(result.join('')).toContain('DictEntry');
    });
    it('Values with DictionaryTerm but no Name — shows "<blank>"', () => {
      const result = service.buildRuleCondition(
        { Operator: RuleOperator.Equal, Values: [{ DictionaryTerm: {} }] } as any, {} as any, 'f1', 1, false, 0
      );
      expect(result.join('')).toContain('<blank>');
    });
    it('Multiple Values — adds " or " between values', () => {
      const result = service.buildRuleCondition(
        { Operator: RuleOperator.Equal, Values: [{ UserEntered: 'A' }, { UserEntered: 'B' }] } as any,
        {} as any, 'f1', 1, false, 0
      );
      expect(result).toContain(' or ');
    });

    it('Group Operator with Conditions — recurses into children', () => {
      const buildSpy = spyOn(service, 'buildRuleCondition').and.callThrough();
      const ruleCondition: any = {
        Operator: RuleOperator.Group,
        Conditions: [{ Operator: RuleOperator.Equal }],
      };
      service.buildRuleCondition(ruleCondition, {} as any, 'f1', 1, false, 0);
      expect(buildSpy.calls.count()).toBeGreaterThan(1);
    });

    it('Group Operator with LogicalOperator at level 0 — wraps in div', () => {
      const ruleCondition: any = {
        Operator: RuleOperator.Group,
        Conditions: [{ Operator: RuleOperator.Equal }, { Operator: RuleOperator.Equal }],
        LogicalOperator: 'and',
      };
      const result = service.buildRuleCondition(ruleCondition, {} as any, 'f1', 1, false, 0);
      expect(result.join('')).toContain('padding-left:50px');
    });

    it('Group Operator with LogicalOperator at level 1 — uses plain text (no div)', () => {
      const ruleCondition: any = {
        Operator: RuleOperator.Group,
        Conditions: [{ Operator: RuleOperator.Equal }, { Operator: RuleOperator.Equal }],
        LogicalOperator: 'or',
      };
      const result = service.buildRuleCondition(ruleCondition, {} as any, 'f1', 1, false, 1);
      const joined = result.join('');
      expect(joined).toContain(' OR ');
      expect(joined).not.toContain('padding-left:50px');
    });

    it('Group Operator with level > 0 — inserts lineBreak between conditions', () => {
      const ruleCondition: any = {
        Operator: RuleOperator.Group,
        Conditions: [{ Operator: RuleOperator.Equal }, { Operator: RuleOperator.Equal }],
      };
      const result = service.buildRuleCondition(ruleCondition, {} as any, 'f1', 1, false, 1);
      expect(result).toContain(service.lineBreak);
    });
  });

  // ─── setShowRules ──────────────────────────────────────────────────────────

  describe('setShowRules Tests', () => {
    it('null test', (done) => {
      service.setShowRules(null);
      service.showRules$.subscribe((value) => { expect(value).toBeNull(); done(); });
    });
    it('undefined test', (done) => {
      service.setShowRules(undefined);
      service.showRules$.subscribe((value) => { expect(value).toBeUndefined(); done(); });
    });
    it('true test', (done) => {
      service.setShowRules(true);
      service.showRules$.subscribe((value) => { expect(value).toBeTrue(); done(); });
    });
    it('false test', (done) => {
      service.setShowRules(false);
      service.showRules$.subscribe((value) => { expect(value).toBeFalse(); done(); });
    });
  });

  // ─── setHasRules ───────────────────────────────────────────────────────────

  describe('setHasRules Tests', () => {
    it('true test — emits true on hasRules$', (done) => {
      service.setHasRules(true);
      service.hasRules$.subscribe((value) => { expect(value).toBeTrue(); done(); });
    });
    it('false test — emits false on hasRules$', (done) => {
      service.setHasRules(false);
      service.hasRules$.subscribe((value) => { expect(value).toBeFalse(); done(); });
    });
    it('default hasRules$ value is false', (done) => {
      service.hasRules$.subscribe((value) => { expect(value).toBeFalse(); done(); });
    });
  });

  // ─── setUserFieldLoaded ────────────────────────────────────────────────────

  describe('setUserFieldLoaded Tests', () => {
    it('default userFieldLoaded$ value is null', (done) => {
      service.userFieldLoaded$.subscribe((value) => { expect(value).toBeNull(); done(); });
    });
    it('true test — emits true on userFieldLoaded$', (done) => {
      service.setUserFieldLoaded(true);
      service.userFieldLoaded$.subscribe((value) => { expect(value).toBeTrue(); done(); });
    });
    it('false test — emits false on userFieldLoaded$', (done) => {
      service.setUserFieldLoaded(false);
      service.userFieldLoaded$.subscribe((value) => { expect(value).toBeFalse(); done(); });
    });
  });

  // ─── checkFieldHasRules ────────────────────────────────────────────────────

  describe('checkFieldHasRules Tests', () => {
    it('null test', () => { expect(service.checkFieldHasRules(null)).toBeFalse(); });
    it('undefined test', () => { expect(service.checkFieldHasRules(undefined)).toBeFalse(); });
    it('empty object test', () => { expect(service.checkFieldHasRules({})).toBeFalse(); });
    it('null rulesDisplayData test', () => { expect(service.checkFieldHasRules({ rulesDisplayData: null })).toBeFalse(); });
    it('empty rulesDisplayData test', () => { expect(service.checkFieldHasRules({ rulesDisplayData: [] })).toBeFalse(); });
    it('non-empty rulesDisplayData test', () => { expect(service.checkFieldHasRules({ rulesDisplayData: [1] })).toBeTrue(); });
  });

  // ─── showHideFieldRulesIcon ────────────────────────────────────────────────

  describe('showHideFieldRulesIcon Tests', () => {
    it('checkFieldHasRules returns false — setHasRules not called', () => {
      const setHasRulesSpy = spyOn(service, 'setHasRules').and.callThrough();
      spyOn(service, 'checkFieldHasRules').and.returnValue(false);
      service.showHideFieldRulesIcon(null);
      expect(setHasRulesSpy).not.toHaveBeenCalled();
    });
    it('checkFieldHasRules returns true — setHasRules called with true', () => {
      const setHasRulesSpy = spyOn(service, 'setHasRules').and.callThrough();
      spyOn(service, 'checkFieldHasRules').and.returnValue(true);
      service.showHideFieldRulesIcon({ rulesDisplayData: [1] });
      expect(setHasRulesSpy).toHaveBeenCalledWith(true);
    });
    it('undefined fieldData — checkFieldHasRules still called', () => {
      const checkSpy = spyOn(service, 'checkFieldHasRules').and.returnValue(false);
      service.showHideFieldRulesIcon(undefined);
      expect(checkSpy).toHaveBeenCalledTimes(1);
    });

    /**
     * AB#1769091, pinning the mechanism the fix works around rather than changing it: this is a one-way
     * latch - a field without rules does not turn the flag back off. Anything that can load a second
     * form without a `NavigationEnd` (the Form Definition preview modal) therefore has to clear it
     * itself; see `form-preview-form.component.ts`'s reset on `ngOnInit` / `refresh`.
     */
    it('is a one-way latch — a rule-less field does not clear a flag an earlier field set', () => {
      const seen: boolean[] = [];
      service.hasRules$.subscribe((has) => seen.push(has));

      service.showHideFieldRulesIcon({ rulesDisplayData: [1] });
      service.showHideFieldRulesIcon({ rulesDisplayData: [] });

      expect(seen).toEqual([false, true]);
    });
  });

  // ─── displayRuleData ───────────────────────────────────────────────────────

  describe('displayRuleData Tests', () => {
    it('null data — does not open modal', () => {
      const showSpy = spyOn(modalService, 'show');
      service.displayRuleData(null);
      expect(showSpy).not.toHaveBeenCalled();
    });
    it('data with empty rulesDisplayData — does not open modal', () => {
      const showSpy = spyOn(modalService, 'show');
      service.displayRuleData({ rulesDisplayData: [] });
      expect(showSpy).not.toHaveBeenCalled();
    });
    it('data with rulesDisplayData — opens modal', () => {
      const showSpy = spyOn(modalService, 'show');
      spyOn(Utilities, 'getModalOptions').and.returnValue({} as any);
      const data: any = {
        rulesDisplayData: [{ displayData: ['<tr>row</tr>'] }],
        Prompt: 'Test Field',
      };
      service.displayRuleData(data);
      expect(showSpy).toHaveBeenCalled();
    });
    it('builds rulesDisplayDataHTML when not yet set', () => {
      spyOn(modalService, 'show');
      spyOn(Utilities, 'getModalOptions').and.returnValue({} as any);
      const data: any = {
        rulesDisplayData: [{ displayData: ['<tr>content</tr>'] }],
        Prompt: 'FP',
      };
      service.displayRuleData(data);
      expect(data.rulesDisplayDataHTML).toBe('<table><tr>content</tr></table>');
    });
    it('skips rebuilding rulesDisplayDataHTML when already set', () => {
      spyOn(modalService, 'show');
      spyOn(Utilities, 'getModalOptions').and.returnValue({} as any);
      const data: any = {
        rulesDisplayData: [{ displayData: ['<tr>NEW</tr>'] }],
        rulesDisplayDataHTML: '<table>EXISTING</table>',
        Prompt: 'FP',
      };
      service.displayRuleData(data);
      expect(data.rulesDisplayDataHTML).toBe('<table>EXISTING</table>');
    });
    it('uses fieldName as modal title when present', () => {
      spyOn(modalService, 'show');
      const getModalSpy = spyOn(Utilities, 'getModalOptions').and.returnValue({} as any);
      const data: any = { rulesDisplayData: [{ displayData: ['x'] }], fieldName: 'MyField', Prompt: 'PromptField' };
      service.displayRuleData(data);
      expect((getModalSpy.calls.mostRecent().args[0] as any).title).toContain('MyField');
    });
    it('falls back to Prompt when fieldName absent', () => {
      spyOn(modalService, 'show');
      const getModalSpy = spyOn(Utilities, 'getModalOptions').and.returnValue({} as any);
      const data: any = { rulesDisplayData: [{ displayData: ['x'] }], Prompt: 'ThePrompt' };
      service.displayRuleData(data);
      expect((getModalSpy.calls.mostRecent().args[0] as any).title).toContain('ThePrompt');
    });
    it('falls back to Name when fieldName and Prompt absent', () => {
      spyOn(modalService, 'show');
      const getModalSpy = spyOn(Utilities, 'getModalOptions').and.returnValue({} as any);
      const data: any = { rulesDisplayData: [{ displayData: ['x'] }], Name: 'TheName' };
      service.displayRuleData(data);
      expect((getModalSpy.calls.mostRecent().args[0] as any).title).toContain('TheName');
    });
    it('rulesDisplayData with empty displayData — contributes nothing to HTML', () => {
      spyOn(modalService, 'show');
      spyOn(Utilities, 'getModalOptions').and.returnValue({} as any);
      const data: any = {
        rulesDisplayData: [{ displayData: [] }],
        Prompt: 'FP',
      };
      service.displayRuleData(data);
      expect(data.rulesDisplayDataHTML).toBe('<table></table>');
    });
  });
});
