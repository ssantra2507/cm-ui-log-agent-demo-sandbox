import { SimpleChange, SimpleChanges, NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { LogicContainerComponent } from './logic-container.component';
import { RulesTabService } from 'src/cm-services/core/rules-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { AuthenticationService } from 'src/cm-services/public-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { Dictionary, DictTerm, RuleAction } from 'projects/cm-midas-api';
import { of, Subject, throwError } from 'rxjs';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const EMPTY_DICT: DictTerm = { OID: 0, Code: '', Name: '' };

function makeActionGroup(overrides: Record<string, any> = {}): FormGroup {
  return new FormGroup({
    Action: new FormControl(overrides['Action'] ?? null),
    Message: new FormControl(overrides['Message'] ?? ''),
    Value: new FormControl(overrides['Value'] ?? ''),
    FieldTerm: new FormControl(overrides['FieldTerm'] ?? null),
    DictionaryTerm: new FormControl(overrides['DictionaryTerm'] ?? null),
    Dictionary: new FormControl(overrides['Dictionary'] ?? null),
    FieldIDs: new FormArray(
      (overrides['FieldIDs'] ?? []).map((f: DictTerm) => new FormControl<DictTerm>(f))
    ),
  });
}

function makeRule(overrides: Record<string, any> = {}): FormGroup {
  return new FormGroup({
    EventType: new FormControl(overrides['EventType'] ?? 'On Load/Change'),
    ApplyAlways: new FormControl(overrides['ApplyAlways'] ?? false),
    RootCondition: new FormGroup({ Conditions: new FormArray([]) }),
    Actions: new FormArray([makeActionGroup(overrides)]),
  });
}

// ---------------------------------------------------------------------------
// Spec
// ---------------------------------------------------------------------------

describe('LogicContainerComponent', () => {
  let component: LogicContainerComponent;
  let fixture: ComponentFixture<LogicContainerComponent>;
  let svc: jasmine.SpyObj<RulesTabService>;
  let authSvc: jasmine.SpyObj<AuthenticationService>;
  let fdSvc: jasmine.SpyObj<FormDefinitionService>;

  beforeEach(async () => {
    svc = jasmine.createSpyObj<RulesTabService>('RulesTabService', [
      'getActionsForEventType',
      'getActionFieldOptions',
      'toLocalFieldDict',
      'isFieldListAction',
      'isMessageAction',
      'isSetValueAction',
      'getActionLabel',
      'responseTypeHasFixedValueList',
      'getFixedValueOptions',
      'allowsBlankSetValue',
      'setValueUsesLocalCodedList',
      'setValueUsesDictLookup',
      'getCategoricalValueOptions',
      'setValueUsesDictionaryLookup',
      'getSubCriteriaOptions',
      'fieldDictionaryValue',
      'resolveFieldDictionary',
      'actionFieldResponseType',
    ]);
    // Run the real lookup against the spy's (initially empty) app-var list, so the criteria-driven tests
    // below exercise the actual resolution rather than a canned value.
    (svc as any).actionAppVarFields = [];
    svc.actionFieldResponseType.and.callFake((id, criteria) =>
      RulesTabService.prototype.actionFieldResponseType.call(svc, id, criteria)
    );

    svc.getActionsForEventType.and.returnValue([]);
    svc.getActionFieldOptions.and.returnValue([]);
    svc.toLocalFieldDict.and.returnValue({ Results: { Results: [], ColumnHeaders: ['Name'] } });
    svc.isFieldListAction.and.returnValue(false);
    svc.isMessageAction.and.returnValue(false);
    svc.isSetValueAction.and.returnValue(false);
    svc.getActionLabel.and.returnValue('');
    svc.responseTypeHasFixedValueList.and.returnValue(false);
    svc.getFixedValueOptions.and.returnValue([]);
    svc.allowsBlankSetValue.and.returnValue(false);
    svc.setValueUsesLocalCodedList.and.returnValue(false);
    svc.setValueUsesDictLookup.and.returnValue(false);
    svc.getCategoricalValueOptions.and.returnValue([]);
    svc.setValueUsesDictionaryLookup.and.returnValue(false);
    svc.getSubCriteriaOptions.and.returnValue([]);
    svc.fieldDictionaryValue.and.returnValue(null);
    svc.resolveFieldDictionary.and.returnValue({ dictionary: '', dictionaryNo: 0 });
    // No staged WorkID, so the Set Value dictionary fetch never fires in these tests. `condDictWorkId` is a
    // signal (a property, not a method), so `createSpyObj` doesn't create it — stub it as a callable spy.
    (svc as any).condDictWorkId = jasmine.createSpy('condDictWorkId').and.returnValue(0);

    authSvc = jasmine.createSpyObj<AuthenticationService>('AuthenticationService', ['getSessionId']);
    (authSvc.getSessionId as jasmine.Spy).and.returnValue('SID123');

    fdSvc = jasmine.createSpyObj<FormDefinitionService>('FormDefinitionService', ['getUserFormDefnConditionNew']);

    await TestBed.configureTestingModule({
      imports: [LogicContainerComponent, ReactiveFormsModule],
      providers: [
        { provide: RulesTabService, useValue: svc },
        // Only the session id is consumed (the Set Value picker's `DictLookupID`), so a spy is enough and
        // keeps the real service's HTTP/session dependencies out of the component's spec.
        { provide: AuthenticationService, useValue: authSvc },
        { provide: FormDefinitionService, useValue: fdSvc },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(LogicContainerComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => fixture?.destroy());

  // =========================================================================
  // INITIAL STATE
  // =========================================================================

  describe('INITIAL STATE', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should default criteria to empty array', () => {
      expect(component.criteria).toEqual([]);
    });

    it('should default readOnly to false', () => {
      expect(component.readOnly).toBeFalse();
    });

    it('should default actionOptions to empty array', () => {
      expect(component.actionOptions).toEqual([]);
    });

    it('should default actionFieldOptions to empty array', () => {
      expect(component.actionFieldOptions).toEqual([]);
    });
  });

  // =========================================================================
  // GETTERS
  // =========================================================================

  describe('rootCondition getter', () => {
    it('should return the RootCondition FormGroup from the rule', () => {
      component.rule = makeRule();
      expect(component.rootCondition).toBeTruthy();
      expect(component.rootCondition instanceof FormGroup).toBeTrue();
    });

    it('should return falsy when rule is null', () => {
      component.rule = null as any;
      expect(component.rootCondition).toBeFalsy();
    });
  });

  describe('actionGroup getter', () => {
    it('should return the first Actions group', () => {
      component.rule = makeRule({ Action: RuleAction.Warning });
      expect(component.actionGroup).toBeTruthy();
      expect(component.actionGroup.get('Action')!.value).toBe(RuleAction.Warning);
    });

    it('should return falsy when rule is null', () => {
      component.rule = null as any;
      expect(component.actionGroup).toBeFalsy();
    });
  });

  describe('eventType getter', () => {
    it('should return the EventType value', () => {
      component.rule = makeRule({ EventType: 'On Save' });
      expect(component.eventType).toBe('On Save');
    });

    it('should return empty string when rule is null', () => {
      component.rule = null as any;
      expect(component.eventType).toBe('');
    });
  });

  describe('applyAlways getter', () => {
    it('should return true when ApplyAlways is true', () => {
      component.rule = makeRule({ ApplyAlways: true });
      expect(component.applyAlways).toBeTrue();
    });

    it('should return false when ApplyAlways is false', () => {
      component.rule = makeRule({ ApplyAlways: false });
      expect(component.applyAlways).toBeFalse();
    });

    it('should return false when rule is null', () => {
      component.rule = null as any;
      expect(component.applyAlways).toBeFalse();
    });
  });

  describe('selectedAction getter', () => {
    it('should return the Action value from the first action group', () => {
      component.rule = makeRule({ Action: RuleAction.Disable });
      expect(component.selectedAction).toBe(RuleAction.Disable);
    });

    it('should return falsy when no action is set', () => {
      component.rule = makeRule({ Action: null });
      expect(component.selectedAction).toBeFalsy();
    });
  });

  describe('isFieldListAction getter', () => {
    it('should delegate to service', () => {
      component.rule = makeRule({ Action: RuleAction.Visible });
      svc.isFieldListAction.and.returnValue(true);
      expect(component.isFieldListAction).toBeTrue();
    });
  });

  describe('isMessageAction getter', () => {
    it('should delegate to service', () => {
      component.rule = makeRule({ Action: RuleAction.Warning });
      svc.isMessageAction.and.returnValue(true);
      expect(component.isMessageAction).toBeTrue();
    });
  });

  describe('isSetValueAction getter', () => {
    it('should delegate to service', () => {
      component.rule = makeRule({ Action: RuleAction.SetValue });
      svc.isSetValueAction.and.returnValue(true);
      expect(component.isSetValueAction).toBeTrue();
    });
  });

  describe('setValueFieldTerm getter', () => {
    // Legacy holds a Set Value target in FieldIDs[0], not FieldTerm — this reads the same slot.
    it('should return the first FieldIDs entry when OID is set', () => {
      const term: DictTerm = { OID: 5, Code: 'C', Name: 'Field' };
      component.rule = makeRule({ FieldIDs: [term] });
      expect(component.setValueFieldTerm).toEqual(term);
    });

    it('should return empty dict when FieldIDs is empty', () => {
      component.rule = makeRule({ FieldIDs: [] });
      expect(component.setValueFieldTerm).toEqual({ OID: 0, Code: '', Name: '' });
    });

    it('should return empty dict when first entry OID is 0', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 0, Code: '', Name: '' }] });
      expect(component.setValueFieldTerm).toEqual({ OID: 0, Code: '', Name: '' });
    });
  });

  describe('actionFieldTerm getter', () => {
    it('should return the first FieldIDs entry when OID is set', () => {
      const term: DictTerm = { OID: 10, Code: '', Name: 'Test' };
      component.rule = makeRule({ FieldIDs: [term] });
      expect(component.actionFieldTerm).toEqual(term);
    });

    it('should return empty dict when FieldIDs is empty', () => {
      component.rule = makeRule({ FieldIDs: [] });
      expect(component.actionFieldTerm).toEqual({ OID: 0, Code: '', Name: '' });
    });

    it('should return empty dict when first entry has OID 0', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 0, Code: '', Name: '' }] });
      expect(component.actionFieldTerm).toEqual({ OID: 0, Code: '', Name: '' });
    });
  });

  describe('fieldIds getter', () => {
    it('should return the FieldIDs FormArray', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 1, Code: '', Name: 'F' }] });
      expect(component.fieldIds).toBeInstanceOf(FormArray);
      expect(component.fieldIds.length).toBe(1);
    });

    it('should return falsy when rule is null', () => {
      component.rule = null as any;
      expect(component.fieldIds).toBeFalsy();
    });
  });

  describe('actionFieldPills getter', () => {
    it('should return names from FieldIDs', () => {
      component.rule = makeRule({
        FieldIDs: [
          { OID: 1, Code: '', Name: 'Alpha' },
          { OID: 2, Code: '', Name: 'Beta' },
        ],
      });
      expect(component.actionFieldPills).toEqual(['Alpha', 'Beta']);
    });

    it('should filter out entries with empty names', () => {
      component.rule = makeRule({
        FieldIDs: [
          { OID: 1, Code: '', Name: 'Alpha' },
          { OID: 2, Code: '', Name: '' },
        ],
      });
      expect(component.actionFieldPills).toEqual(['Alpha']);
    });

    it('should return empty array when no FieldIDs', () => {
      component.rule = makeRule({ FieldIDs: [] });
      expect(component.actionFieldPills).toEqual([]);
    });
  });

  describe('actionLabel getter', () => {
    it('should delegate to service', () => {
      component.rule = makeRule({ Action: RuleAction.Warning });
      svc.getActionLabel.and.returnValue('Warning');
      expect(component.actionLabel).toBe('Warning');
    });
  });

  // =========================================================================
  // setValueResponseType / setValueHasFixedOptions / setValueFixedOptions
  // =========================================================================

  describe('setValueResponseType getter', () => {
    // Resolves the response type from the field held in FieldIDs[0] (the legacy Set Value slot).
    it('should return empty when FieldIDs is empty', () => {
      component.rule = makeRule({ FieldIDs: [] });
      component.criteria = [];
      expect(component.setValueResponseType).toBe('');
    });

    it('should return empty when first FieldIDs OID is 0', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 0, Code: '', Name: '' }] });
      expect(component.setValueResponseType).toBe('');
    });

    it('should return the response type uppercased when field is found in criteria', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      component.criteria = [
        { FieldID: 5, ResponseValidation: { Name: 'Checkbox' } } as any,
      ];
      expect(component.setValueResponseType).toBe('CHECKBOX');
    });

    it('should return empty when field is not found in criteria', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 99, Code: '', Name: 'X' }] });
      component.criteria = [{ FieldID: 1, ResponseValidation: { Name: 'Text' } } as any];
      expect(component.setValueResponseType).toBe('');
    });

    // An API app-var action field (e.g. `:COMPLETED`) is not a criteria row — its type comes from the
    // app-var list, so a boolean app-var gets the True/False / Yes/No dropdown instead of free text.
    it('should resolve an app-var focus field from the service app-var list', () => {
      (svc as any).actionAppVarFields = [{ fieldId: 99, name: ':COMPLETED', responseType: 'Checkbox' }];
      component.rule = makeRule({ FieldIDs: [{ OID: 99, Code: '', Name: ':COMPLETED' }] });
      component.criteria = [{ FieldID: 1, ResponseValidation: { Name: 'Text' } } as any];
      expect(component.setValueResponseType).toBe('CHECKBOX');
    });
  });

  describe('action field options order', () => {
    it('should list the focus field options in ascending name order', () => {
      svc.getActionFieldOptions.and.returnValue([
        { key: '3', text: 'YES/NO' },
        { key: '1', text: 'select single' },
        { key: '2', text: 'Checkbox' },
      ]);
      component.rule = makeRule({});
      component.ngOnChanges({ rule: {} as any });
      expect(component.actionFieldOptions.map((o) => o.text)).toEqual(['Checkbox', 'select single', 'YES/NO']);
    });
  });

  describe('setValueHasFixedOptions getter', () => {
    it('should delegate to service with the resolved response type', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      component.criteria = [{ FieldID: 5, ResponseValidation: { Name: 'CHECKBOX' } } as any];
      svc.responseTypeHasFixedValueList.and.returnValue(true);
      expect(component.setValueHasFixedOptions).toBeTrue();
      expect(svc.responseTypeHasFixedValueList).toHaveBeenCalledWith('CHECKBOX');
    });
  });

  describe('setValueFixedOptions getter', () => {
    it('should delegate to service', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      component.criteria = [{ FieldID: 5, ResponseValidation: { Name: 'CHECKBOX' } } as any];
      const opts = [{ key: 'True', text: 'True' }, { key: 'False', text: 'False' }];
      svc.getFixedValueOptions.and.returnValue(opts);
      expect(component.setValueFixedOptions).toBe(opts);
    });
  });

  // =========================================================================
  // Set Value on a SELECT-family field — picked from the field's SubCriteria, else its own dictionary.
  // Legacy round-trip is DictionaryTerm only (Value is never written): UserFormDefinition.vb:13023-13031.
  // =========================================================================

  describe('SELECT-family Set Value value picker', () => {
    const selectField = () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'Payer' }] });
      component.criteria = [{ FieldID: 5, ResponseValidation: { Name: 'SELECT SINGLE' } } as any];
      svc.setValueUsesDictionaryLookup.and.returnValue(true);
    };

    it('should not use a dictionary picker when no focus field is selected', () => {
      component.rule = makeRule({ FieldIDs: [] });
      svc.setValueUsesDictionaryLookup.and.returnValue(true);
      expect(component.setValueUsesDictionaryLookup).toBeFalse();
    });

    it('should delegate the response-type test to the service', () => {
      selectField();
      expect(component.setValueUsesDictionaryLookup).toBeTrue();
      expect(svc.setValueUsesDictionaryLookup).toHaveBeenCalledWith('SELECT SINGLE');
    });

    it('should use the SubCriteria local list when the field declares SubCriteria', () => {
      selectField();
      svc.getSubCriteriaOptions.and.returnValue([{ key: '11', text: 'Medicare' }]);
      expect(component.setValueUsesSubCriteriaList).toBeTrue();
      expect(svc.getSubCriteriaOptions).toHaveBeenCalledWith(5, component.criteria);
      expect(component.setValueSubCriteriaDict.Results.Results).toEqual([
        { OID: 11, Code: '', Name: 'Medicare' },
      ]);
    });

    // The list is the field's own declared values, not the whole dictionary, so it is named for that.
    it('should name the SubCriteria list FieldValues', () => {
      selectField();
      svc.getSubCriteriaOptions.and.returnValue([{ key: '11', text: 'Medicare' }]);
      expect(component.setValueSubCriteriaDict.Results.Title).toBe('FieldValues');
    });

    // The fallback: an unrestricted SELECT field still picks from a dictionary, just the whole one.
    it('should fall back to the field\'s own dictionary when it declares no SubCriteria', () => {
      selectField();
      svc.getSubCriteriaOptions.and.returnValue([]);
      svc.resolveFieldDictionary.and.returnValue({ dictionary: 'Payer', dictionaryNo: 0 });
      expect(component.setValueUsesSubCriteriaList).toBeFalse();
      expect(component.setValueDictionary).toBe('Payer');
      expect(component.setValueDictLookupID).toBe('');
    });

    it('should build a session-staged DictLookupID for a non-enum dictionary', () => {
      selectField();
      svc.getSubCriteriaOptions.and.returnValue([]);
      svc.resolveFieldDictionary.and.returnValue({ dictionary: 'NotDefinedInEnum', dictionaryNo: 2501 });
      expect(component.setValueDictLookupID).toBe('SID123.2501');
    });

    it('should persist a pick to DictionaryTerm and leave Value untouched', () => {
      selectField();
      component.onSetValueDictChange({ OID: 11, Code: 'MC', Name: 'Medicare' });
      expect(component.actionGroup.get('DictionaryTerm')?.value).toEqual({
        OID: 11,
        Code: 'MC',
        Name: 'Medicare',
      });
      expect(component.actionGroup.get('Value')?.value).toBe('');
    });

    it('should clear DictionaryTerm on an empty pick (a blank Set Value is legal here)', () => {
      selectField();
      component.actionGroup.get('DictionaryTerm')?.setValue({ OID: 11, Code: '', Name: 'Medicare' });
      component.onSetValueDictChange(EMPTY_DICT);
      expect(component.actionGroup.get('DictionaryTerm')?.value).toBeNull();
    });

    it('should ignore an echo of the term already held so opening a rule does not dirty it', () => {
      selectField();
      component.actionGroup.get('DictionaryTerm')?.setValue({ OID: 11, Code: '', Name: 'Medicare' });
      component.rule.markAsPristine();
      component.onSetValueDictChange({ OID: 11, Code: '', Name: 'Medicare' });
      expect(component.rule.dirty).toBeFalse();
    });

    it('should show the held DictionaryTerm in the read-only pill (Value is never written)', () => {
      selectField();
      component.actionGroup.get('DictionaryTerm')?.setValue({ OID: 11, Code: '', Name: 'Medicare' });
      expect(component.setValueDisplay).toBe('Medicare');
    });
  });

  // =========================================================================
  // Set Value coded (RADIO GROUP) value — local coded dropdown; legacy round-trip is FieldTerm + Value
  // =========================================================================

  describe('setValueUsesLocalCodedList getter', () => {
    it('should delegate to service with the resolved response type', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      component.criteria = [{ FieldID: 5, ResponseValidation: { Name: 'RADIO GROUP' } } as any];
      svc.setValueUsesLocalCodedList.and.returnValue(true);
      expect(component.setValueUsesLocalCodedList).toBeTrue();
      expect(svc.setValueUsesLocalCodedList).toHaveBeenCalledWith('RADIO GROUP');
    });
  });

  // =========================================================================
  // Set Value Multi Select value — live dictionary lookup (ADO 1761493)
  // =========================================================================

  describe('setValueUsesDictLookup getter', () => {
    it('should delegate to service with the resolved response type', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      component.criteria = [{ FieldID: 5, ResponseValidation: { Name: 'SELECT MULTIPLE' } } as any];
      svc.setValueUsesDictLookup.and.returnValue(true);
      expect(component.setValueUsesDictLookup).toBeTrue();
      expect(svc.setValueUsesDictLookup).toHaveBeenCalledWith('SELECT MULTIPLE');
    });

    it('should be false for a response type the service does not flag', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      component.criteria = [{ FieldID: 5, ResponseValidation: { Name: 'TEXT' } } as any];
      svc.setValueUsesDictLookup.and.returnValue(false);
      expect(component.setValueUsesDictLookup).toBeFalse();
    });
  });

  // The enum-key / LookupID cascade itself belongs to `RulesTabService.resolveFieldDictionary` (the shared
  // owner the condition side's value picker uses too), so these assert the delegation and the session-id
  // join this component adds on top — not the cascade, which the service's own spec covers.
  describe('setValueDictionary getter', () => {
    it('should delegate to resolveFieldDictionary with field OID, criteria and the persisted Dictionary', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }], Dictionary: 'RiskEventTypes_8' });
      component.criteria = [{ FieldID: 5, ResponseValidation: { Name: 'SELECT MULTIPLE' } } as any];
      svc.resolveFieldDictionary.and.returnValue({ dictionary: 'EventTypes', dictionaryNo: 0 });
      expect(component.setValueDictionary).toBe('EventTypes');
      expect(svc.resolveFieldDictionary).toHaveBeenCalledWith(5, component.criteria, 'RiskEventTypes_8' as any);
    });

    it('should pass field OID 0 when no focus field is selected', () => {
      component.rule = makeRule({ FieldIDs: [] });
      expect(component.setValueDictionary).toBe('');
      expect(svc.resolveFieldDictionary).toHaveBeenCalledWith(0, component.criteria, null as any);
    });

    it('should return the NotDefinedInEnum sentinel the service resolves', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      svc.resolveFieldDictionary.and.returnValue({
        dictionary: DictionaryEnum.NotDefinedInEnum,
        dictionaryNo: 999,
      });
      expect(component.setValueDictionary).toBe(DictionaryEnum.NotDefinedInEnum);
    });
  });

  describe('setValueDictLookupID getter', () => {
    it('should return empty when the service resolves no dictionaryNo (enum dictionary)', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      svc.resolveFieldDictionary.and.returnValue({ dictionary: 'EventTypes', dictionaryNo: 0 });
      expect(component.setValueDictLookupID).toBe('');
      expect(authSvc.getSessionId).not.toHaveBeenCalled();
    });

    it('should join SessionID.DictionaryNo when the service resolves a dictionaryNo', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      svc.resolveFieldDictionary.and.returnValue({
        dictionary: DictionaryEnum.NotDefinedInEnum,
        dictionaryNo: 77,
      });
      expect(component.setValueDictLookupID).toBe('SID123.77');
    });

    it('should return empty when nothing is resolved at all', () => {
      component.rule = makeRule({ FieldIDs: [] });
      expect(component.setValueDictLookupID).toBe('');
    });
  });

  // `resolveFieldDictionary` is an O(n) scan of `criteria` and BOTH public bindings are in the template, so
  // an un-memoized getter scans twice per change-detection cycle — and could pair a key from one scan with a
  // LookupID from another if `criteria` were swapped between the two reads.
  describe('setValueDictBinding memoization', () => {
    beforeEach(() => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      component.criteria = [{ FieldID: 5, ResponseValidation: { Name: 'SELECT MULTIPLE' } } as any];
      svc.resolveFieldDictionary.and.returnValue({
        dictionary: DictionaryEnum.NotDefinedInEnum,
        dictionaryNo: 77,
      });
    });

    it('should resolve once for both bindings in the same cycle', () => {
      expect(component.setValueDictionary).toBe(DictionaryEnum.NotDefinedInEnum);
      expect(component.setValueDictLookupID).toBe('SID123.77');
      expect(svc.resolveFieldDictionary).toHaveBeenCalledTimes(1);
    });

    it('should re-resolve when the focus field changes', () => {
      component.setValueDictionary;
      component.onSetValueFieldChange({ OID: 9, Code: '', Name: 'Other' });
      component.setValueDictionary;
      expect(svc.resolveFieldDictionary).toHaveBeenCalledTimes(2);
      expect(svc.resolveFieldDictionary.calls.mostRecent().args[0]).toBe(9);
    });

    it('should re-resolve when the criteria input is replaced', () => {
      component.setValueDictionary;
      const next = [{ FieldID: 5, ResponseValidation: { Name: 'SELECT SINGLE' } } as any];
      component.criteria = next;
      component.setValueDictionary;
      expect(svc.resolveFieldDictionary).toHaveBeenCalledTimes(2);
      expect(svc.resolveFieldDictionary.calls.mostRecent().args[1]).toBe(next);
    });

    it('should re-resolve when the persisted Dictionary changes', () => {
      component.setValueDictionary;
      component.actionGroup.get('Dictionary')!.setValue('RiskEventTypes_8');
      component.setValueDictionary;
      expect(svc.resolveFieldDictionary).toHaveBeenCalledTimes(2);
      expect(svc.resolveFieldDictionary.calls.mostRecent().args[2]).toBe('RiskEventTypes_8' as any);
    });

    it('should keep the two bindings in step across a re-resolve', () => {
      expect(component.setValueDictionary).toBe(DictionaryEnum.NotDefinedInEnum);
      svc.resolveFieldDictionary.and.returnValue({ dictionary: 'EventTypes', dictionaryNo: 0 });
      component.criteria = [{ FieldID: 5, ResponseValidation: { Name: 'SELECT SINGLE' } } as any];
      expect(component.setValueDictionary).toBe('EventTypes');
      expect(component.setValueDictLookupID).toBe('');
    });
  });

  describe('onSetValueDictLookupChange', () => {
    // Legacy SELECT-family Value save (UserFormDefinition.vb:13317-13339): the picked dictionary term is
    // written to DictionaryTerm (OID + Name), and any stale free-text Value is cleared.
    it('should write DictionaryTerm and clear Value, mark dirty, emit treeChanged', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }], Value: 'stale' });
      const spy = spyOn(component.treeChanged, 'emit');
      component.onSetValueDictLookupChange({ OID: 42, Code: '', Name: 'Agitation' });
      expect(component.actionGroup.get('DictionaryTerm')!.value).toEqual({ OID: 42, Code: '', Name: 'Agitation' });
      expect(component.actionGroup.get('Value')!.value).toBe('');
      expect(component.rule.dirty).toBeTrue();
      expect(spy).toHaveBeenCalled();
    });

    it('should ignore an echo of the already-held term (no dirtying)', () => {
      component.rule = makeRule({
        FieldIDs: [{ OID: 5, Code: '', Name: 'F' }],
        DictionaryTerm: { OID: 42, Code: '', Name: 'Agitation' },
      });
      component.rule.markAsPristine();
      const spy = spyOn(component.treeChanged, 'emit');
      component.onSetValueDictLookupChange({ OID: 42, Code: '', Name: 'Agitation' });
      expect(component.rule.dirty).toBeFalse();
      expect(spy).not.toHaveBeenCalled();
    });

    it('should use empty Name when term Name is undefined', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      component.onSetValueDictLookupChange({ OID: 42, Code: '', Name: undefined as any });
      expect(component.actionGroup.get('DictionaryTerm')!.value).toEqual({ OID: 42, Code: '', Name: '' });
    });

    // Only a same-OID *and* same-Name pick is an echo: a term whose display name has since been renamed in
    // the dictionary is a real change and must be re-written, or the pill keeps showing the stale name.
    it('should re-write a same-OID term whose Name differs', () => {
      component.rule = makeRule({
        FieldIDs: [{ OID: 5, Code: '', Name: 'F' }],
        DictionaryTerm: { OID: 42, Code: '', Name: 'Old Name' },
      });
      const spy = spyOn(component.treeChanged, 'emit');
      component.onSetValueDictLookupChange({ OID: 42, Code: '', Name: 'Agitation' });
      expect(component.actionGroup.get('DictionaryTerm')!.value).toEqual({ OID: 42, Code: '', Name: 'Agitation' });
      expect(spy).toHaveBeenCalled();
    });

    it('should treat a null OID as an echo of the unset DictionaryTerm (no-op)', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      const spy = spyOn(component.treeChanged, 'emit');
      component.onSetValueDictLookupChange({ OID: undefined as any, Code: '', Name: '' });
      expect(component.actionGroup.get('DictionaryTerm')!.value).toBeNull();
      expect(spy).not.toHaveBeenCalled();
    });

    it('should treat a nameless same-OID pick as an echo of a nameless held term', () => {
      component.rule = makeRule({
        FieldIDs: [{ OID: 5, Code: '', Name: 'F' }],
        DictionaryTerm: { OID: 42, Code: '', Name: undefined as any },
      });
      const spy = spyOn(component.treeChanged, 'emit');
      component.onSetValueDictLookupChange({ OID: 42, Code: '', Name: undefined as any });
      expect(spy).not.toHaveBeenCalled();
    });
  });

  describe('setValueCodedOptions getter', () => {
    it('should return the field\'s coded options from the service', () => {
      const opts = [{ key: '1', text: 'One' }, { key: '2', text: 'Two' }];
      svc.getCategoricalValueOptions.and.returnValue(opts);
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      component.criteria = [{ FieldID: 5, ResponseValidation: { Name: 'RADIO GROUP' } } as any];
      expect(component.setValueCodedOptions).toEqual(opts);
      expect(svc.getCategoricalValueOptions).toHaveBeenCalledWith(5, component.criteria);
    });

    it('should be empty when no focus field is selected', () => {
      component.rule = makeRule({ FieldIDs: [] });
      expect(component.setValueCodedOptions).toEqual([]);
      expect(svc.getCategoricalValueOptions).not.toHaveBeenCalled();
    });

    it('should fold a held coded value (FieldTerm) not in the option list so it still renders', () => {
      svc.getCategoricalValueOptions.and.returnValue([{ key: '1', text: 'One' }]);
      component.rule = makeRule({
        FieldIDs: [{ OID: 5, Code: '', Name: 'F' }],
        FieldTerm: { OID: 0, Code: '9', Name: 'Legacy' },
      });
      expect(component.setValueCodedOptions).toEqual([
        { key: '1', text: 'One' },
        { key: '9', text: 'Legacy' },
      ]);
    });
  });

  describe('setValueCodedDict getter', () => {
    it('should map coded options to a synthetic local lookup result', () => {
      svc.getCategoricalValueOptions.and.returnValue([{ key: 'a', text: 'Alpha' }]);
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      const dict = component.setValueCodedDict;
      expect(dict.Results.NumResults).toBe(1);
      expect(dict.Results.Results).toEqual([{ OID: 1, Code: 'a', Name: 'Alpha' }]);
    });
  });

  describe('setValueCodedTerm getter', () => {
    it('should return an empty term when no coded value is held', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      expect(component.setValueCodedTerm).toEqual({ OID: 0, Code: '', Name: '' });
    });

    it('should resolve the held FieldTerm code to its option and carry the synthetic OID', () => {
      svc.getCategoricalValueOptions.and.returnValue([{ key: 'x', text: 'Ex' }, { key: 'y', text: 'Why' }]);
      component.rule = makeRule({
        FieldIDs: [{ OID: 5, Code: '', Name: 'F' }],
        FieldTerm: { OID: 0, Code: 'y', Name: 'Why' },
      });
      expect(component.setValueCodedTerm).toEqual({ OID: 2, Code: 'y', Name: 'Why' });
    });

    it('should return the same reference while the held code is unchanged', () => {
      svc.getCategoricalValueOptions.and.returnValue([{ key: 'x', text: 'Ex' }, { key: 'y', text: 'Why' }]);
      component.rule = makeRule({
        FieldIDs: [{ OID: 5, Code: '', Name: 'F' }],
        FieldTerm: { OID: 0, Code: 'y', Name: 'Why' },
      });
      expect(component.setValueCodedTerm).toBe(component.setValueCodedTerm);
    });
  });

  /*
   * Every `[value]`-bound picker getter must hand back a stable reference while its term is unchanged.
   * `cm-dictionary`'s `value` setter runs on each new reference and resets the typed text to `null`, so a
   * fresh empty term per change-detection pass sent the typeahead lookup out with no `Input` and the
   * Set Value "Value" picker listed the whole dictionary instead of filtering.
   */
  describe('empty picker terms are stable references', () => {
    beforeEach(() => {
      component.rule = makeRule({ FieldIDs: [] });
    });

    it('setValueDictTerm', () => {
      expect(component.setValueDictTerm).toBe(component.setValueDictTerm);
      expect(component.setValueDictTerm).toEqual({ OID: 0, Code: '', Name: '' });
    });

    it('setValueFieldTerm', () => {
      expect(component.setValueFieldTerm).toBe(component.setValueFieldTerm);
    });

    it('actionFieldTerm', () => {
      expect(component.actionFieldTerm).toBe(component.actionFieldTerm);
    });

    it('setValueCodedTerm', () => {
      expect(component.setValueCodedTerm).toBe(component.setValueCodedTerm);
    });
  });

  describe('onSetValueCodedChange', () => {
    // Legacy RADIO GROUP contract (UserFormDefinition.vb:13038-13052): FieldTerm = re-display helper,
    // Value = the text stored in Cache. Both must be written or the value disappears on save-and-reopen.
    it('should write FieldTerm (with Code) and mirror the display text into Value', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }], Value: 'stale' });
      component.onSetValueCodedChange({ OID: 3, Code: 'k', Name: 'Kilo' });
      expect(component.actionGroup.get('FieldTerm')?.value).toEqual({ OID: 3, Code: 'k', Name: 'Kilo' });
      expect(component.actionGroup.get('Value')?.value).toBe('Kilo');
      expect(component.rule.dirty).toBeTrue();
    });

    it('should ignore an echo of the already-held code (no dirtying)', () => {
      component.rule = makeRule({
        FieldIDs: [{ OID: 5, Code: '', Name: 'F' }],
        FieldTerm: { OID: 0, Code: 'k', Name: 'Kilo' },
      });
      component.rule.markAsPristine();
      component.onSetValueCodedChange({ OID: 1, Code: 'k', Name: 'Kilo' });
      expect(component.rule.dirty).toBeFalse();
    });
  });

  describe('setValueDisplay getter (read-only summary pill)', () => {
    it('should show the persisted Value display text', () => {
      component.rule = makeRule({ Value: 'Yes', FieldTerm: { OID: 0, Code: '1', Name: 'Yes' } });
      expect(component.setValueDisplay).toBe('Yes');
    });

    it('should fall back to FieldTerm.Name when Value is blank', () => {
      component.rule = makeRule({ Value: '', FieldTerm: { OID: 0, Code: '1', Name: 'Yes' } });
      expect(component.setValueDisplay).toBe('Yes');
    });

    it('should be empty when neither is set', () => {
      component.rule = makeRule({ Value: '', FieldTerm: null });
      expect(component.setValueDisplay).toBe('');
    });

    it('should fall back to DictionaryTerm.Name when Value and FieldTerm are both blank', () => {
      component.rule = makeRule({
        Value: '',
        FieldTerm: null,
        DictionaryTerm: { OID: 42, Code: '', Name: 'Agitation' },
      });
      expect(component.setValueDisplay).toBe('Agitation');
    });

    it('should prefer Value over a held DictionaryTerm', () => {
      component.rule = makeRule({
        Value: 'Kept',
        DictionaryTerm: { OID: 42, Code: '', Name: 'Agitation' },
      });
      expect(component.setValueDisplay).toBe('Kept');
    });
  });

  describe('setValueValueMissing for a coded (RADIO GROUP) value', () => {
    beforeEach(() => svc.isSetValueAction.and.returnValue(true));

    it('should be false when a coded FieldTerm.Code is held even with a blank Value', () => {
      component.rule = makeRule({
        FieldIDs: [{ OID: 5, Code: '', Name: 'F' }],
        Value: '',
        FieldTerm: { OID: 0, Code: '7', Name: 'Seven' },
      });
      component.criteria = [{ FieldID: 5, ResponseValidation: { Name: 'RADIO GROUP' } } as any];
      expect(component.setValueValueMissing).toBeFalse();
    });

    // Deliberate divergence from legacy: a RADIO GROUP value is mandatory even though allowsBlankSetValue
    // returns true for it, so an empty coded value fires the inline error on Done.
    it('should be true for an empty RADIO GROUP value despite allowsBlankSetValue being true', () => {
      svc.allowsBlankSetValue.and.returnValue(true);
      svc.setValueUsesLocalCodedList.and.returnValue(true);
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }], Value: '', FieldTerm: null });
      component.criteria = [{ FieldID: 5, ResponseValidation: { Name: 'RADIO GROUP' } } as any];
      expect(component.setValueValueMissing).toBeTrue();
    });
  });

  // =========================================================================
  // setValueValueMissing — inline mandatory-value gate beside the Value control
  // =========================================================================

  describe('setValueValueMissing getter', () => {
    beforeEach(() => {
      svc.isSetValueAction.and.returnValue(true);
      // By default the response type is not exempt from the mandatory-value check.
      svc.allowsBlankSetValue.and.returnValue(false);
    });

    it('should be false when the action is not Set Value', () => {
      svc.isSetValueAction.and.returnValue(false);
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }], Value: '' });
      expect(component.setValueValueMissing).toBeFalse();
    });

    it('should be true when no focus field is selected and the value is blank', () => {
      component.rule = makeRule({ FieldIDs: [], Value: '' });
      expect(component.setValueValueMissing).toBeTrue();
    });

    it('should be true when a focus field is selected but value is blank and blank is not allowed', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }], Value: '' });
      component.criteria = [{ FieldID: 5, ResponseValidation: { Name: 'TEXT' } } as any];
      expect(component.setValueValueMissing).toBeTrue();
      expect(svc.allowsBlankSetValue).toHaveBeenCalledWith('TEXT');
    });

    it('should be false when a value is present', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }], Value: 'X' });
      expect(component.setValueValueMissing).toBeFalse();
    });

    it('should treat a null Value control as blank', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      component.actionGroup.get('Value')!.setValue(null);
      expect(component.setValueValueMissing).toBeTrue();
    });

    it('should treat a whitespace-only value as blank', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }], Value: '   ' });
      expect(component.setValueValueMissing).toBeTrue();
    });

    it('should be false when a DictionaryTerm is selected even with a blank value', () => {
      component.rule = makeRule({
        FieldIDs: [{ OID: 5, Code: '', Name: 'F' }],
        Value: '',
        DictionaryTerm: { OID: 9, Code: '', Name: 'D' },
      });
      expect(component.setValueValueMissing).toBeFalse();
    });

    it('should be false when the response type allows a blank value', () => {
      svc.allowsBlankSetValue.and.returnValue(true);
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }], Value: '' });
      component.criteria = [{ FieldID: 5, ResponseValidation: { Name: 'CHECKBOX' } } as any];
      expect(component.setValueValueMissing).toBeFalse();
    });
  });

  // =========================================================================
  // ngOnChanges
  // =========================================================================

  describe('ngOnChanges', () => {
    it('should refresh action options and field options when rule changes', () => {
      component.rule = makeRule();
      const refreshSpy = spyOn(component, 'refreshActionOptions');
      const fieldSpy = spyOn<any>(component, 'refreshActionFieldOptions');
      component.ngOnChanges({ rule: new SimpleChange(null, component.rule, false) } as SimpleChanges);
      expect(refreshSpy).toHaveBeenCalled();
      expect(fieldSpy).toHaveBeenCalled();
    });

    it('should refresh action options when criteria changes', () => {
      component.rule = makeRule();
      const refreshSpy = spyOn(component, 'refreshActionOptions');
      component.ngOnChanges({ criteria: new SimpleChange([], [], false) } as SimpleChanges);
      expect(refreshSpy).toHaveBeenCalled();
    });

    it('should call watchEventType when rule changes', () => {
      component.rule = makeRule();
      const watchSpy = spyOn<any>(component, 'watchEventType').and.stub();
      component.ngOnChanges({ rule: new SimpleChange(null, component.rule, false) } as SimpleChanges);
      expect(watchSpy).toHaveBeenCalled();
    });

    it('should not call watchEventType when only criteria changes', () => {
      component.rule = makeRule();
      const watchSpy = spyOn<any>(component, 'watchEventType').and.stub();
      component.ngOnChanges({ criteria: new SimpleChange([], [], false) } as SimpleChanges);
      expect(watchSpy).not.toHaveBeenCalled();
    });

    it('should not refresh when neither rule nor criteria changes', () => {
      const refreshSpy = spyOn(component, 'refreshActionOptions');
      component.ngOnChanges({ readOnly: new SimpleChange(false, true, false) } as SimpleChanges);
      expect(refreshSpy).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // onActionChange
  // =========================================================================

  describe('onActionChange', () => {
    beforeEach(() => {
      component.rule = makeRule({ Action: RuleAction.Visible });
    });

    it('should return early when key is empty', () => {
      const spy = spyOn(component.treeChanged, 'emit');
      component.onActionChange('');
      expect(spy).not.toHaveBeenCalled();
    });

    it('should return early when key equals the current Action (echo guard)', () => {
      const spy = spyOn(component.treeChanged, 'emit');
      component.onActionChange(RuleAction.Visible);
      expect(spy).not.toHaveBeenCalled();
    });

    it('should set the new action value', () => {
      component.onActionChange(RuleAction.Warning);
      expect(component.actionGroup.get('Action')!.value).toBe(RuleAction.Warning);
    });

    it('should clear Message when new action is not a message action', () => {
      component.rule = makeRule({ Action: RuleAction.Warning, Message: 'old msg' });
      svc.isMessageAction.and.returnValue(false);
      component.onActionChange(RuleAction.Visible);
      expect(component.actionGroup.get('Message')!.value).toBe('');
    });

    it('should NOT clear Message when new action IS a message action', () => {
      component.rule = makeRule({ Action: RuleAction.Visible, Message: 'keep me' });
      svc.isMessageAction.and.returnValue(true);
      component.onActionChange(RuleAction.Warning);
      expect(component.actionGroup.get('Message')!.value).toBe('keep me');
    });

    it('should always clear Value, FieldTerm, DictionaryTerm, Dictionary', () => {
      component.rule = makeRule({
        Action: RuleAction.SetValue,
        Value: 'old',
        FieldTerm: { OID: 1, Code: '', Name: 'F' },
        DictionaryTerm: { OID: 2, Code: '', Name: 'D' },
        Dictionary: { OID: 3, Code: '', Name: 'Dict' },
      });
      component.onActionChange(RuleAction.Warning);
      expect(component.actionGroup.get('Value')!.value).toBe('');
      expect(component.actionGroup.get('FieldTerm')!.value).toBeNull();
      expect(component.actionGroup.get('DictionaryTerm')!.value).toBeNull();
      expect(component.actionGroup.get('Dictionary')!.value).toBeNull();
    });

    it('should always clear FieldIDs', () => {
      component.rule = makeRule({
        Action: RuleAction.Visible,
        FieldIDs: [{ OID: 1, Code: '', Name: 'F' }],
      });
      component.onActionChange(RuleAction.Warning);
      expect(component.fieldIds.length).toBe(0);
    });

    it('should mark rule dirty and emit treeChanged', () => {
      const spy = spyOn(component.treeChanged, 'emit');
      component.onActionChange(RuleAction.Disable);
      expect(component.rule.dirty).toBeTrue();
      expect(spy).toHaveBeenCalled();
    });

    it('should refresh action field options', () => {
      const spy = spyOn<any>(component, 'refreshActionFieldOptions');
      component.onActionChange(RuleAction.Disable);
      expect(spy).toHaveBeenCalled();
    });
  });

  // =========================================================================
  // onActionFieldChange
  // =========================================================================

  describe('onActionFieldChange', () => {
    beforeEach(() => {
      component.rule = makeRule({ FieldIDs: [] });
    });

    it('should return early when OID matches the existing first entry (echo guard)', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      const spy = spyOn(component.treeChanged, 'emit');
      component.onActionFieldChange({ OID: 5, Code: '', Name: 'F' });
      expect(spy).not.toHaveBeenCalled();
    });

    it('should return early when both OIDs are 0 (empty echo)', () => {
      component.rule = makeRule({ FieldIDs: [] });
      const spy = spyOn(component.treeChanged, 'emit');
      component.onActionFieldChange({ OID: 0, Code: '', Name: '' });
      expect(spy).not.toHaveBeenCalled();
    });

    it('should clear and push new field when OID is non-zero', () => {
      const spy = spyOn(component.treeChanged, 'emit');
      component.onActionFieldChange({ OID: 10, Code: '', Name: 'New Field' });
      expect(component.fieldIds.length).toBe(1);
      const term = component.fieldIds.at(0).value as DictTerm;
      expect(term.OID).toBe(10);
      expect(term.Name).toBe('New Field');
      expect(spy).toHaveBeenCalled();
    });

    it('should clear FieldIDs when OID is 0 (deselect)', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      component.onActionFieldChange({ OID: 0, Code: '', Name: '' });
      expect(component.fieldIds.length).toBe(0);
    });

    it('should mark rule dirty', () => {
      component.onActionFieldChange({ OID: 7, Code: '', Name: 'X' });
      expect(component.rule.dirty).toBeTrue();
    });
  });

  // =========================================================================
  // onSetValueFieldChange
  // =========================================================================

  describe('onSetValueFieldChange', () => {
    // Legacy persists a Set Value target in FieldIDs[0], so the field is pushed there (round-trip), the
    // stale FieldTerm is nulled out, and Value is cleared.
    beforeEach(() => {
      component.rule = makeRule({ FieldIDs: [] });
    });

    it('should return early when OID matches the existing FieldIDs[0] OID (echo guard)', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      const spy = spyOn(component.treeChanged, 'emit');
      component.onSetValueFieldChange({ OID: 5, Code: '', Name: 'F' });
      expect(spy).not.toHaveBeenCalled();
    });

    it('should return early when both OIDs are 0', () => {
      component.rule = makeRule({ FieldIDs: [] });
      const spy = spyOn(component.treeChanged, 'emit');
      component.onSetValueFieldChange({ OID: 0, Code: '', Name: '' });
      expect(spy).not.toHaveBeenCalled();
    });

    it('should push the field into FieldIDs[0] with the new OID and Name', () => {
      const spy = spyOn(component.treeChanged, 'emit');
      component.onSetValueFieldChange({ OID: 8, Code: 'C', Name: 'New' });
      expect(component.fieldIds.length).toBe(1);
      const term = component.fieldIds.at(0).value as DictTerm;
      expect(term.OID).toBe(8);
      expect(term.Name).toBe('New');
      expect(spy).toHaveBeenCalled();
    });

    it('should null out the stale FieldTerm slot', () => {
      component.rule = makeRule({ FieldTerm: { OID: 1, Code: '', Name: 'stale' }, FieldIDs: [] });
      component.onSetValueFieldChange({ OID: 8, Code: '', Name: 'New' });
      expect(component.actionGroup.get('FieldTerm')!.value).toBeNull();
    });

    it('should clear FieldIDs when OID is 0 (deselect)', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      component.onSetValueFieldChange({ OID: 0, Code: '', Name: '' });
      expect(component.fieldIds.length).toBe(0);
    });

    it('should clear Value when field changes', () => {
      component.rule = makeRule({ FieldIDs: [], Value: 'old value' });
      component.onSetValueFieldChange({ OID: 3, Code: '', Name: 'F' });
      expect(component.actionGroup.get('Value')!.value).toBe('');
    });

    it('should mark rule dirty', () => {
      component.onSetValueFieldChange({ OID: 3, Code: '', Name: 'F' });
      expect(component.rule.dirty).toBeTrue();
    });

    it('should clear a stale coded value (FieldTerm + DictionaryTerm) from the previous field', () => {
      component.rule = makeRule({
        FieldIDs: [{ OID: 5, Code: '', Name: 'F' }],
        FieldTerm: { OID: 0, Code: '7', Name: 'Seven' },
        DictionaryTerm: { OID: 0, Code: '7', Name: 'Seven' },
      });
      component.onSetValueFieldChange({ OID: 8, Code: '', Name: 'New' });
      expect(component.actionGroup.get('FieldTerm')!.value).toBeNull();
      expect(component.actionGroup.get('DictionaryTerm')!.value).toBeNull();
    });
  });

  // =========================================================================
  // refreshActionOptions
  // =========================================================================

  describe('refreshActionOptions', () => {
    it('should call service with eventType and applyAlways', () => {
      component.rule = makeRule({ EventType: 'On Save', ApplyAlways: true });
      const opts = [{ key: 'Warning', text: 'Warning' }];
      svc.getActionsForEventType.and.returnValue(opts);
      component.refreshActionOptions();
      expect(svc.getActionsForEventType).toHaveBeenCalledWith('On Save', true);
      expect(component.actionOptions).toBe(opts);
    });
  });

  // =========================================================================
  // refreshActionFieldOptions (private)
  // =========================================================================

  describe('refreshActionFieldOptions (private)', () => {
    it('should call service with selected action and criteria', () => {
      component.rule = makeRule({ Action: RuleAction.Visible });
      component.criteria = [{ FieldID: 1, Criteria: 'F' } as any];
      const opts = [{ key: '1', text: 'F' }];
      const dict = { Results: { Results: [{ OID: 1, Name: 'F', Code: '' }], ColumnHeaders: ['Name'] } };
      svc.getActionFieldOptions.and.returnValue(opts);
      svc.toLocalFieldDict.and.returnValue(dict);

      component['refreshActionFieldOptions']();

      expect(svc.getActionFieldOptions).toHaveBeenCalledWith(RuleAction.Visible, component.criteria);
      expect(svc.toLocalFieldDict).toHaveBeenCalledWith(opts);
      // A sorted copy, not the service's array.
      expect(component.actionFieldOptions).toEqual(opts);
      expect(component.actionFieldDict).toBe(dict);
    });
  });

  // =========================================================================
  // watchEventType (private) — integration via EventType/ApplyAlways changes
  // =========================================================================

  describe('watchEventType (private)', () => {
    it('should refresh options when EventType value changes on the rule', () => {
      component.rule = makeRule({ EventType: 'On Load/Change' });
      component.ngOnChanges({ rule: new SimpleChange(null, component.rule, false) } as SimpleChanges);

      const refreshSpy = spyOn(component, 'refreshActionOptions');
      component.rule.get('EventType')!.setValue('On Save');
      expect(refreshSpy).toHaveBeenCalled();
    });

    it('should refresh options when ApplyAlways value changes on the rule', () => {
      component.rule = makeRule({ ApplyAlways: false });
      component.ngOnChanges({ rule: new SimpleChange(null, component.rule, false) } as SimpleChanges);

      const refreshSpy = spyOn(component, 'refreshActionOptions');
      component.rule.get('ApplyAlways')!.setValue(true);
      expect(refreshSpy).toHaveBeenCalled();
    });

    it('should unsubscribe previous watch when rule input changes', () => {
      const rule1 = makeRule();
      component.rule = rule1;
      component.ngOnChanges({ rule: new SimpleChange(null, rule1, false) } as SimpleChanges);

      const rule2 = makeRule();
      component.rule = rule2;
      component.ngOnChanges({ rule: new SimpleChange(rule1, rule2, false) } as SimpleChanges);

      const refreshSpy = spyOn(component, 'refreshActionOptions');
      // Changing rule1's EventType should NOT trigger refresh (old subscription torn down)
      rule1.get('EventType')!.setValue('On Save');
      expect(refreshSpy).not.toHaveBeenCalled();

      // Changing rule2's EventType SHOULD trigger refresh
      rule2.get('EventType')!.setValue('On Save');
      expect(refreshSpy).toHaveBeenCalled();
    });

    it('should not throw when rule is null', () => {
      component.rule = null as any;
      expect(() =>
        component.ngOnChanges({ rule: new SimpleChange(null, null, false) } as SimpleChanges)
      ).not.toThrow();
    });
  });

  // =========================================================================
  // TARGETED BRANCH COVERAGE — null/undefined fallback paths
  // =========================================================================

  describe('null-fallback branches', () => {
    // setValueResponseType: criteria is null → ?? [] fallback
    it('setValueResponseType should use empty array when criteria is null', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      component.criteria = null as any;
      expect(component.setValueResponseType).toBe('');
    });

    // actionFieldPills: fieldIds is null → ?? [] fallback (line 189)
    it('actionFieldPills should return empty when rule is null (fieldIds null)', () => {
      component.rule = null as any;
      expect(component.actionFieldPills).toEqual([]);
    });

    // onActionFieldChange: term.Name is undefined → ?? '' fallback (line 235)
    it('onActionFieldChange should use empty Name when term Name is undefined', () => {
      component.rule = makeRule({ FieldIDs: [] });
      component.onActionFieldChange({ OID: 10, Code: '', Name: undefined as any });
      const term = component.fieldIds.at(0).value as DictTerm;
      expect(term.Name).toBe('');
    });

    // onSetValueFieldChange: term.Name is undefined → ?? '' fallback
    it('onSetValueFieldChange should use empty Name when term Name is undefined', () => {
      component.rule = makeRule({ FieldIDs: [] });
      component.onSetValueFieldChange({ OID: 8, Code: '', Name: undefined as any });
      const term = component.fieldIds.at(0).value as DictTerm;
      expect(term.Name).toBe('');
    });
  });

  // =========================================================================
  // actionMissing — the inline cue on the Action dropdown itself
  // =========================================================================

  describe('actionMissing getter', () => {
    it('should be true when no action is selected', () => {
      component.rule = makeRule({ Action: null });
      expect(component.actionMissing).toBeTrue();
    });

    it('should be false once an action is selected', () => {
      component.rule = makeRule({ Action: RuleAction.Warning });
      expect(component.actionMissing).toBeFalse();
    });

    it('should be true when rule is null', () => {
      component.rule = null as any;
      expect(component.actionMissing).toBeTrue();
    });
  });

  // =========================================================================
  // setValueValueRequired — the single owner of "is a value mandatory at all"
  // =========================================================================

  describe('setValueValueRequired getter', () => {
    beforeEach(() => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      component.criteria = [{ FieldID: 5, ResponseValidation: { Name: 'TEXT' } } as any];
    });

    it('should be false when the action is not Set Value', () => {
      svc.isSetValueAction.and.returnValue(false);
      expect(component.setValueValueRequired).toBeFalse();
    });

    it('should be true when no focus field is selected', () => {
      svc.isSetValueAction.and.returnValue(true);
      component.rule = makeRule({ FieldIDs: [] });
      expect(component.setValueValueRequired).toBeTrue();
    });

    it('should be true when the response type does not allow a blank value', () => {
      svc.isSetValueAction.and.returnValue(true);
      svc.allowsBlankSetValue.and.returnValue(false);
      expect(component.setValueValueRequired).toBeTrue();
    });

    it('should be false when the response type allows a blank value and is not a coded list', () => {
      svc.isSetValueAction.and.returnValue(true);
      svc.allowsBlankSetValue.and.returnValue(true);
      svc.setValueUsesLocalCodedList.and.returnValue(false);
      expect(component.setValueValueRequired).toBeFalse();
    });

    // The coded-list short-circuit: a RADIO GROUP value is mandatory even where legacy would allow blank.
    it('should be true for a coded list even when blank is otherwise allowed', () => {
      svc.isSetValueAction.and.returnValue(true);
      svc.allowsBlankSetValue.and.returnValue(true);
      svc.setValueUsesLocalCodedList.and.returnValue(true);
      expect(component.setValueValueRequired).toBeTrue();
    });
  });

  // =========================================================================
  // SubCriteria domain — remaining branches
  // =========================================================================

  describe('setValueSubCriteriaOptions / setValueUsesSubCriteriaList', () => {
    it('should delegate with field OID 0 when no focus field is selected', () => {
      component.rule = makeRule({ FieldIDs: [] });
      expect(component.setValueSubCriteriaOptions).toEqual([]);
      expect(svc.getSubCriteriaOptions).toHaveBeenCalledWith(0, component.criteria);
    });

    // Short-circuit: SubCriteria only matter for a dictionary-backed target.
    it('should not use the SubCriteria list when the target is not dictionary-backed', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      svc.setValueUsesDictionaryLookup.and.returnValue(false);
      svc.getSubCriteriaOptions.and.returnValue([{ key: '11', text: 'Medicare' }]);
      expect(component.setValueUsesSubCriteriaList).toBeFalse();
    });

    it('should map an option whose key is not numeric to OID 0', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      svc.getSubCriteriaOptions.and.returnValue([{ key: 'abc', text: 'Alpha' }]);
      expect(component.setValueSubCriteriaDict.Results.Results).toEqual([{ OID: 0, Code: '', Name: 'Alpha' }]);
      expect(component.setValueSubCriteriaDict.Results.NumResults).toBe(1);
    });
  });

  // =========================================================================
  // Coded (RADIO GROUP) list — remaining branches
  // =========================================================================

  describe('setValueCodedOptions / setValueCodedTerm remaining branches', () => {
    it('should fall back to an empty list when the service returns undefined', () => {
      svc.getCategoricalValueOptions.and.returnValue(undefined as any);
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      expect(component.setValueCodedOptions).toEqual([]);
    });

    it('should not duplicate a held code that is already in the option list', () => {
      svc.getCategoricalValueOptions.and.returnValue([{ key: '9', text: 'Nine' }]);
      component.rule = makeRule({
        FieldIDs: [{ OID: 5, Code: '', Name: 'F' }],
        FieldTerm: { OID: 0, Code: '9', Name: 'Nine' },
      });
      expect(component.setValueCodedOptions).toEqual([{ key: '9', text: 'Nine' }]);
    });

    it('should label a folded-in code with its own code when the held term has no Name', () => {
      svc.getCategoricalValueOptions.and.returnValue([]);
      component.rule = makeRule({
        FieldIDs: [{ OID: 5, Code: '', Name: 'F' }],
        FieldTerm: { OID: 0, Code: '9', Name: undefined as any },
      });
      expect(component.setValueCodedOptions).toEqual([{ key: '9', text: '9' }]);
    });

    // A held code absent from the service's list is *folded into* `setValueCodedOptions`, so it always
    // resolves to a synthetic OID — it is appended last, which is what this pins down. (The `i >= 0 ? … : 0`
    // false arm in `setValueCodedTerm` is unreachable through the real getter for that reason; the next test
    // isolates it by stubbing the option list.)
    it('should give a folded-in held code the synthetic OID of its appended position', () => {
      svc.getCategoricalValueOptions.and.returnValue([{ key: 'x', text: 'Ex' }]);
      component.rule = makeRule({
        FieldIDs: [{ OID: 5, Code: '', Name: 'F' }],
        FieldTerm: { OID: 0, Code: 'zzz', Name: 'Zed' },
      });
      expect(component.setValueCodedTerm).toEqual({ OID: 2, Code: 'zzz', Name: 'Zed' });
    });

    it('should fall back to OID 0 when the held code is not among the option list', () => {
      component.rule = makeRule({
        FieldIDs: [{ OID: 5, Code: '', Name: 'F' }],
        FieldTerm: { OID: 0, Code: 'zzz', Name: 'Zed' },
      });
      spyOnProperty(component, 'setValueCodedOptions', 'get').and.returnValue([]);
      expect(component.setValueCodedTerm).toEqual({ OID: 0, Code: 'zzz', Name: 'Zed' });
    });

    it('should use an empty Name when the held coded term has none', () => {
      svc.getCategoricalValueOptions.and.returnValue([{ key: 'y', text: 'Why' }]);
      component.rule = makeRule({
        FieldIDs: [{ OID: 5, Code: '', Name: 'F' }],
        FieldTerm: { OID: 0, Code: 'y', Name: undefined as any },
      });
      expect(component.setValueCodedTerm).toEqual({ OID: 1, Code: 'y', Name: '' });
    });
  });

  describe('onSetValueCodedChange remaining branches', () => {
    it('should treat a blank pick against an unset FieldTerm as an echo (no-op)', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }], FieldTerm: null });
      const spy = spyOn(component.treeChanged, 'emit');
      component.onSetValueCodedChange({ OID: 0, Code: '', Name: '' });
      expect(component.actionGroup.get('FieldTerm')!.value).toBeNull();
      expect(spy).not.toHaveBeenCalled();
    });

    it('should write OID 0 and an empty Value when the picked term has no OID or Name', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      component.onSetValueCodedChange({ OID: undefined as any, Code: 'k', Name: undefined as any });
      expect(component.actionGroup.get('FieldTerm')!.value).toEqual({ OID: 0, Code: 'k', Name: '' });
      expect(component.actionGroup.get('Value')!.value).toBe('');
    });

    it('should emit treeChanged on a real pick', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      const spy = spyOn(component.treeChanged, 'emit');
      component.onSetValueCodedChange({ OID: 3, Code: 'k', Name: 'Kilo' });
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('onSetValueDictChange remaining branches', () => {
    it('should use an empty Code when the picked term has none', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      component.onSetValueDictChange({ OID: 11, Code: undefined as any, Name: 'Medicare' });
      expect(component.actionGroup.get('DictionaryTerm')!.value).toEqual({
        OID: 11,
        Code: '',
        Name: 'Medicare',
      });
    });

    it('should use an empty Name when the picked term has none', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      component.onSetValueDictChange({ OID: 11, Code: 'MC', Name: undefined as any });
      expect(component.actionGroup.get('DictionaryTerm')!.value).toEqual({ OID: 11, Code: 'MC', Name: '' });
    });

    it('should treat a blank pick against an unset DictionaryTerm as an echo (no-op)', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      const spy = spyOn(component.treeChanged, 'emit');
      component.onSetValueDictChange(EMPTY_DICT);
      expect(spy).not.toHaveBeenCalled();
    });
  });

  describe('setValueDictTerm getter', () => {
    it('should return the held DictionaryTerm when it carries an OID', () => {
      const term: DictTerm = { OID: 11, Code: '', Name: 'Medicare' };
      component.rule = makeRule({ DictionaryTerm: term });
      expect(component.setValueDictTerm).toEqual(term);
    });

    it('should return an empty term when the held DictionaryTerm has OID 0', () => {
      component.rule = makeRule({ DictionaryTerm: { OID: 0, Code: '', Name: 'x' } });
      expect(component.setValueDictTerm).toEqual({ OID: 0, Code: '', Name: '' });
    });

    it('should return an empty term when nothing is held', () => {
      component.rule = makeRule({ DictionaryTerm: null });
      expect(component.setValueDictTerm).toEqual({ OID: 0, Code: '', Name: '' });
    });
  });

  describe('setValueDisplay with no action group', () => {
    it('should be empty when rule is null', () => {
      component.rule = null as any;
      expect(component.setValueDisplay).toBe('');
    });
  });

  // =========================================================================
  // onActionChange — the touched reset that keeps the freshly-revealed payload quiet
  // =========================================================================

  describe('onActionChange touched reset', () => {
    it('should clear the action group touched state so the new payload field shows no error yet', () => {
      component.rule = makeRule({ Action: RuleAction.Visible });
      component.rule.markAllAsTouched();
      expect(component.actionGroup.touched).toBeTrue();
      component.onActionChange(RuleAction.SetValue);
      expect(component.actionGroup.touched).toBeFalse();
    });

    it('should not throw when rule is null', () => {
      component.rule = null as any;
      expect(() => component.onActionChange(RuleAction.Warning)).not.toThrow();
    });
  });

  // =========================================================================
  // watchEventType — remaining branches
  // =========================================================================

  describe('watchEventType remaining branches', () => {
    it('should not subscribe when the rule carries neither EventType nor ApplyAlways', () => {
      component.rule = new FormGroup({ Actions: new FormArray([makeActionGroup()]) });
      component.ngOnChanges({ rule: new SimpleChange(null, component.rule, false) } as SimpleChanges);
      expect(component['ruleWatch']).toBeUndefined();
    });

    it('should mark for check when the watched controls change (OnPush)', () => {
      component.rule = makeRule();
      component.ngOnChanges({ rule: new SimpleChange(null, component.rule, false) } as SimpleChanges);
      const markSpy = spyOn(component['cdRef'], 'markForCheck');
      component.rule.get('EventType')!.setValue('On Save');
      expect(markSpy).toHaveBeenCalled();
    });

    it('should refresh the payload field domain when the watched controls change', () => {
      component.rule = makeRule();
      component.ngOnChanges({ rule: new SimpleChange(null, component.rule, false) } as SimpleChanges);
      const fieldSpy = spyOn<any>(component, 'refreshActionFieldOptions');
      component.rule.get('ApplyAlways')!.setValue(true);
      expect(fieldSpy).toHaveBeenCalled();
    });
  });

  // =========================================================================
  // Set Value dictionary — server fallback (`syncSetValueDictionary` / `applyServerSetValueDictionary`)
  // A SELECT-family field whose dictionary is held only in `MidicDictionary` resolves to nothing on the
  // client; the dictionary is fetched from `GetUserFormDefnConditionNew`, as the condition side does.
  // =========================================================================

  describe('Set Value dictionary server fallback', () => {
    const SERVER_DICT = 'FocusSubcriteria_144' as Dictionary;

    function arrangeUnresolvedSelectField(overrides: Record<string, any> = {}): void {
      svc.isSetValueAction.and.returnValue(true);
      svc.setValueUsesDictionaryLookup.and.returnValue(true);
      (svc.condDictWorkId as unknown as jasmine.Spy).and.returnValue(42);
      component.rule = makeRule({ Action: 'SetValue', FieldIDs: [{ OID: 5, Code: '', Name: 'F' }], ...overrides });
    }

    function sync(): void {
      component['syncSetValueDictionary']();
    }

    it('should fetch the field dictionary by FieldID + staged WorkID and stamp it onto the action', () => {
      arrangeUnresolvedSelectField();
      fdSvc.getUserFormDefnConditionNew.and.returnValue(of({ Dictionary: SERVER_DICT }));
      sync();
      expect(fdSvc.getUserFormDefnConditionNew).toHaveBeenCalledOnceWith(5, 42);
      expect(component.actionGroup.get('Dictionary')!.value).toBe(SERVER_DICT);
    });

    it('should not dirty the rule, emit valueChanges or emit treeChanged when stamping', () => {
      arrangeUnresolvedSelectField();
      fdSvc.getUserFormDefnConditionNew.and.returnValue(of({ Dictionary: SERVER_DICT }));
      const valueSpy = jasmine.createSpy('valueChanges');
      component.actionGroup.get('Dictionary')!.valueChanges.subscribe(valueSpy);
      const treeSpy = spyOn(component.treeChanged, 'emit');
      sync();
      expect(component.rule.dirty).toBeFalse();
      expect(valueSpy).not.toHaveBeenCalled();
      expect(treeSpy).not.toHaveBeenCalled();
    });

    it('should mark for check after stamping (OnPush)', () => {
      arrangeUnresolvedSelectField();
      fdSvc.getUserFormDefnConditionNew.and.returnValue(of({ Dictionary: SERVER_DICT }));
      const markSpy = spyOn(component['cdRef'], 'markForCheck');
      sync();
      expect(markSpy).toHaveBeenCalled();
    });

    it('should not fetch when the client already resolves a dictionary', () => {
      arrangeUnresolvedSelectField();
      svc.resolveFieldDictionary.and.returnValue({ dictionary: 'EventTypes', dictionaryNo: 0 });
      sync();
      expect(fdSvc.getUserFormDefnConditionNew).not.toHaveBeenCalled();
    });

    it('should not fetch before the condition dictionary WorkID is staged', () => {
      arrangeUnresolvedSelectField();
      (svc.condDictWorkId as unknown as jasmine.Spy).and.returnValue(0);
      sync();
      expect(fdSvc.getUserFormDefnConditionNew).not.toHaveBeenCalled();
    });

    it('should not fetch for a non-Set Value action', () => {
      arrangeUnresolvedSelectField();
      svc.isSetValueAction.and.returnValue(false);
      sync();
      expect(fdSvc.getUserFormDefnConditionNew).not.toHaveBeenCalled();
    });

    it('should not fetch for a target field outside the SELECT family', () => {
      arrangeUnresolvedSelectField();
      svc.setValueUsesDictionaryLookup.and.returnValue(false);
      sync();
      expect(fdSvc.getUserFormDefnConditionNew).not.toHaveBeenCalled();
    });

    it('should not fetch when no focus field is selected', () => {
      arrangeUnresolvedSelectField({ FieldIDs: [] });
      sync();
      expect(fdSvc.getUserFormDefnConditionNew).not.toHaveBeenCalled();
    });

    it('should ignore a server response carrying the None dictionary', () => {
      arrangeUnresolvedSelectField();
      fdSvc.getUserFormDefnConditionNew.and.returnValue(of({ Dictionary: Dictionary.None }));
      sync();
      expect(component.actionGroup.get('Dictionary')!.value).toBeNull();
    });

    it('should ignore an empty server response', () => {
      arrangeUnresolvedSelectField();
      fdSvc.getUserFormDefnConditionNew.and.returnValue(of(null as any));
      sync();
      expect(component.actionGroup.get('Dictionary')!.value).toBeNull();
    });

    it('should not re-write a dictionary the action already holds', () => {
      arrangeUnresolvedSelectField({ Dictionary: SERVER_DICT });
      fdSvc.getUserFormDefnConditionNew.and.returnValue(of({ Dictionary: SERVER_DICT }));
      const setSpy = spyOn(component.actionGroup.get('Dictionary')!, 'setValue').and.callThrough();
      sync();
      expect(setSpy).not.toHaveBeenCalled();
    });

    it('should drop a late response once the user has moved to another field', () => {
      arrangeUnresolvedSelectField();
      component.fieldIds.clear();
      component.fieldIds.push(new FormControl<DictTerm>({ OID: 9, Code: '', Name: 'Other' }));
      component['applyServerSetValueDictionary'](5, SERVER_DICT);
      expect(component.actionGroup.get('Dictionary')!.value).toBeNull();
    });

    it('should cancel an in-flight fetch when a new field is picked (switchMap)', () => {
      arrangeUnresolvedSelectField();
      const first = new Subject<any>();
      fdSvc.getUserFormDefnConditionNew.and.returnValues(first, of({ Dictionary: 'Payer_31' as Dictionary }));
      sync();
      component.fieldIds.clear();
      component.fieldIds.push(new FormControl<DictTerm>({ OID: 9, Code: '', Name: 'Other' }));
      sync();
      expect(first.observed).toBeFalse();
      first.next({ Dictionary: SERVER_DICT });
      expect(component.actionGroup.get('Dictionary')!.value).toBe('Payer_31' as Dictionary);
    });

    it('should cancel an in-flight fetch when the field no longer needs one', () => {
      arrangeUnresolvedSelectField();
      const pending = new Subject<any>();
      fdSvc.getUserFormDefnConditionNew.and.returnValue(pending);
      sync();
      expect(pending.observed).toBeTrue();
      svc.setValueUsesDictionaryLookup.and.returnValue(false);
      sync();
      expect(pending.observed).toBeFalse();
    });

    it('should survive a failed fetch and still serve the next one', () => {
      arrangeUnresolvedSelectField();
      fdSvc.getUserFormDefnConditionNew.and.returnValues(
        throwError(() => new Error('500')),
        of({ Dictionary: SERVER_DICT })
      );
      expect(() => sync()).not.toThrow();
      expect(component.actionGroup.get('Dictionary')!.value).toBeNull();
      sync();
      expect(component.actionGroup.get('Dictionary')!.value).toBe(SERVER_DICT);
    });

    it('should tolerate a rule with no action group', () => {
      component.rule = new FormGroup({});
      expect(() => component['applyServerSetValueDictionary'](0, SERVER_DICT)).not.toThrow();
    });

    it('should run on ngOnChanges for a rule or criteria change', () => {
      component.rule = makeRule();
      const syncSpy = spyOn<any>(component, 'syncSetValueDictionary');
      component.ngOnChanges({ rule: new SimpleChange(null, component.rule, false) } as SimpleChanges);
      component.ngOnChanges({ criteria: new SimpleChange([], [], false) } as SimpleChanges);
      expect(syncSpy).toHaveBeenCalledTimes(2);
    });

    it('should not run on ngOnChanges for an unrelated input', () => {
      const syncSpy = spyOn<any>(component, 'syncSetValueDictionary');
      component.ngOnChanges({ readOnly: new SimpleChange(false, true, false) } as SimpleChanges);
      expect(syncSpy).not.toHaveBeenCalled();
    });

    it('should run after a Set Value field pick', () => {
      component.rule = makeRule({ FieldIDs: [] });
      const syncSpy = spyOn<any>(component, 'syncSetValueDictionary');
      component.onSetValueFieldChange({ OID: 8, Code: '', Name: 'New' });
      expect(syncSpy).toHaveBeenCalled();
    });

    it('should not stamp the None dictionary from the criteria row on a field pick', () => {
      component.rule = makeRule({ FieldIDs: [] });
      svc.fieldDictionaryValue.and.returnValue(Dictionary.None);
      component.onSetValueFieldChange({ OID: 8, Code: '', Name: 'New' });
      expect(component.actionGroup.get('Dictionary')!.value).toBeNull();
    });

    it('should stamp a real criteria-row dictionary on a field pick', () => {
      component.rule = makeRule({ FieldIDs: [] });
      svc.fieldDictionaryValue.and.returnValue('Payer_31' as Dictionary);
      component.onSetValueFieldChange({ OID: 8, Code: '', Name: 'New' });
      expect(component.actionGroup.get('Dictionary')!.value).toBe('Payer_31' as Dictionary);
    });
  });

  describe('Set Value dictionary re-check on WorkID staging (effect)', () => {
    it('should re-run the dictionary check when the staged WorkID changes', async () => {
      const workId = signal(0);
      (svc as any).condDictWorkId = workId;
      fixture.destroy();
      // The effect only runs when the view is refreshed, so the component has to render — with an empty
      // template, so the child rule-builder components (and their own service needs) stay out of this test.
      TestBed.resetTestingModule();
      await TestBed.configureTestingModule({
        imports: [LogicContainerComponent],
        providers: [
          { provide: RulesTabService, useValue: svc },
          { provide: AuthenticationService, useValue: authSvc },
          { provide: FormDefinitionService, useValue: fdSvc },
        ],
      })
        .overrideComponent(LogicContainerComponent, { set: { template: '', imports: [] } })
        .compileComponents();
      fixture = TestBed.createComponent(LogicContainerComponent);
      component = fixture.componentInstance;
      component.rule = makeRule();
      const syncSpy = spyOn<any>(component, 'syncSetValueDictionary').and.callThrough();
      TestBed.tick();
      syncSpy.calls.reset();
      workId.set(42);
      TestBed.tick();
      expect(syncSpy).toHaveBeenCalled();
    });
  });

  describe('setValueDictBinding guards', () => {
    beforeEach(() => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
    });

    it('should treat a persisted None dictionary as absent when resolving', () => {
      component.actionGroup.get('Dictionary')!.setValue(Dictionary.None);
      component.setValueDictionary;
      expect(svc.resolveFieldDictionary).toHaveBeenCalledWith(5, component.criteria, null as any);
    });

    it('should keep the picker inert for NotDefinedInEnum without a DictionaryNo', () => {
      svc.resolveFieldDictionary.and.returnValue({ dictionary: DictionaryEnum.NotDefinedInEnum, dictionaryNo: 0 });
      expect(component.setValueDictionary).toBe('');
      expect(component.setValueDictLookupID).toBe('');
    });
  });

  // =========================================================================
  // RADIO GROUP Set Value reloaded from the server — no `FieldTerm.Code`
  // The GET returns only `Value` (no `FieldTerm`), so the held option is resolved from what round-trips.
  // =========================================================================

  describe('RADIO GROUP Set Value without FieldTerm.Code (reloaded rule)', () => {
    const OPTIONS = [
      { key: 'sknsn', text: 'sknsn', id: '' },
      { key: 'b', text: 'Bravo', id: '7' },
    ];

    function arrange(overrides: Record<string, any>): void {
      svc.getCategoricalValueOptions.and.returnValue(OPTIONS);
      component.rule = makeRule({ FieldIDs: [{ OID: 18, Code: '', Name: 'grp' }], ...overrides });
    }

    it('should resolve a Value-only action to its option (the live GET shape)', () => {
      arrange({ Value: 'sknsn' });
      expect(component.setValueCodedTerm).toEqual({ OID: 1, Code: 'sknsn', Name: 'sknsn' });
      expect(component.setValueCodedOptions).toEqual(OPTIONS);
    });

    it('should match the option text case- and whitespace-insensitively', () => {
      arrange({ Value: '  BRAVO ' });
      expect(component.setValueCodedTerm).toEqual({ OID: 2, Code: 'b', Name: 'Bravo' });
    });

    it('should match on the option key when the text differs', () => {
      arrange({ Value: 'b' });
      expect(component.setValueCodedTerm.Code).toBe('b');
    });

    it('should prefer a code-less FieldTerm.Name over Value', () => {
      arrange({ FieldTerm: { OID: 0, Code: '', Name: 'Bravo' }, Value: 'sknsn' });
      expect(component.setValueCodedTerm.Code).toBe('b');
    });

    it('should still prefer FieldTerm.Code when present (in-session pick)', () => {
      arrange({ FieldTerm: { OID: 2, Code: 'b', Name: 'Bravo' }, Value: 'sknsn' });
      expect(component.setValueCodedTerm).toEqual({ OID: 2, Code: 'b', Name: 'Bravo' });
    });

    it('should fold in a held text that matches no current option so it still shows', () => {
      arrange({ Value: 'Gone' });
      expect(component.setValueCodedOptions).toEqual([...OPTIONS, { key: 'Gone', text: 'Gone' }]);
      expect(component.setValueCodedTerm).toEqual({ OID: 3, Code: 'Gone', Name: 'Gone' });
    });

    it('should fall back to the held text as the Name when the option is not listed', () => {
      arrange({ Value: 'Zed' });
      spyOnProperty(component, 'setValueCodedOptions', 'get').and.returnValue([]);
      expect(component.setValueCodedTerm).toEqual({ OID: 0, Code: 'Zed', Name: 'Zed' });
    });

    it('should resolve a legacy FieldTerm.OID against the option RadioButtonID', () => {
      arrange({ FieldTerm: { OID: 7, Code: '', Name: '' }, Value: '' });
      expect(component.setValueCodedTerm).toEqual({ OID: 2, Code: 'b', Name: 'Bravo' });
    });

    it('should return an empty term when a legacy FieldTerm.OID matches no option', () => {
      arrange({ FieldTerm: { OID: 99, Code: '', Name: '' }, Value: '' });
      expect(component.setValueCodedTerm).toEqual({ OID: 0, Code: '', Name: '' });
      expect(component.setValueCodedOptions).toEqual(OPTIONS);
    });

    it('should return an empty term when neither FieldTerm nor Value is held', () => {
      arrange({});
      component.actionGroup.get('Value')!.setValue(null);
      expect(component.setValueCodedTerm).toEqual({ OID: 0, Code: '', Name: '' });
    });

    it('should ignore the bind echo of a reloaded value (no dirtying, nothing written)', () => {
      arrange({ Value: 'sknsn' });
      const treeSpy = spyOn(component.treeChanged, 'emit');
      component.onSetValueCodedChange({ OID: 1, Code: 'sknsn', Name: 'sknsn' });
      expect(component.rule.dirty).toBeFalse();
      expect(component.actionGroup.get('FieldTerm')!.value).toBeNull();
      expect(treeSpy).not.toHaveBeenCalled();
    });

    it('should ignore the bind echo of a folded-in unmatched value', () => {
      arrange({ Value: 'Gone' });
      component.onSetValueCodedChange({ OID: 3, Code: 'Gone', Name: 'Gone' });
      expect(component.rule.dirty).toBeFalse();
    });

    it('should write a different pick on a reloaded rule', () => {
      arrange({ Value: 'sknsn' });
      component.onSetValueCodedChange({ OID: 2, Code: 'b', Name: 'Bravo' });
      expect(component.actionGroup.get('FieldTerm')!.value).toEqual({ OID: 2, Code: 'b', Name: 'Bravo' });
      expect(component.actionGroup.get('Value')!.value).toBe('Bravo');
      expect(component.rule.dirty).toBeTrue();
    });
  });
});
