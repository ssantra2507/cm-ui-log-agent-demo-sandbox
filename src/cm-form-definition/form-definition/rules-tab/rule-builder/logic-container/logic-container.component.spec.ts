import { SimpleChange, SimpleChanges, NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { LogicContainerComponent } from './logic-container.component';
import { RulesTabService } from 'src/cm-services/core/rules-tab.service';
import { AuthenticationService } from 'src/cm-services/public-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { DictTerm, RuleAction } from 'projects/cm-midas-api';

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
    ]);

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

    authSvc = jasmine.createSpyObj<AuthenticationService>('AuthenticationService', ['getSessionId']);
    (authSvc.getSessionId as jasmine.Spy).and.returnValue('SID123');

    await TestBed.configureTestingModule({
      imports: [LogicContainerComponent, ReactiveFormsModule],
      providers: [
        { provide: RulesTabService, useValue: svc },
        { provide: AuthenticationService, useValue: authSvc },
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

  describe('setValueDictionary getter', () => {
    it('should return empty when no focus field is selected', () => {
      component.rule = makeRule({ FieldIDs: [] });
      expect(component.setValueDictionary).toBe('');
    });

    it('should return empty when the field is not found in criteria', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      component.criteria = [];
      expect(component.setValueDictionary).toBe('');
    });

    it('should return the enum key when the field dictionary matches a known enum value', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      component.criteria = [
        { FieldID: 5, ResponseValidation: { Name: 'SELECT MULTIPLE' }, DictionaryNumber: 'RiskEventTypes_8' } as any,
      ];
      expect(component.setValueDictionary).toBe('EventTypes');
    });

    it('should return NotDefinedInEnum when the field dictionary does not match any enum value', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      component.criteria = [
        { FieldID: 5, ResponseValidation: { Name: 'SELECT MULTIPLE' }, DictionaryNumber: 'SomeCustomDict_999' } as any,
      ];
      expect(component.setValueDictionary).toBe(DictionaryEnum.NotDefinedInEnum);
    });
  });

  describe('setValueDictLookupID getter', () => {
    it('should return empty when no dictionary is resolved', () => {
      component.rule = makeRule({ FieldIDs: [] });
      expect(component.setValueDictLookupID).toBe('');
    });

    it('should return empty when the dictionary is a known enum member', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      component.criteria = [
        { FieldID: 5, ResponseValidation: { Name: 'SELECT MULTIPLE' }, DictionaryNumber: 'RiskEventTypes_8' } as any,
      ];
      expect(component.setValueDictLookupID).toBe('');
    });

    it('should return SessionID.DictionaryNo for a non-enum dictionary', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      component.criteria = [
        {
          FieldID: 5,
          ResponseValidation: { Name: 'SELECT MULTIPLE' },
          DictionaryNumber: 'SomeCustomDict_999',
          DictionaryNo: 77,
        } as any,
      ];
      expect(component.setValueDictLookupID).toBe('SID123.77');
    });

    it('should return empty when the dictionary is non-enum but the row has no DictionaryNo', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      component.criteria = [
        { FieldID: 5, ResponseValidation: { Name: 'SELECT MULTIPLE' }, DictionaryNumber: 'SomeCustomDict_999' } as any,
      ];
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

    it('should treat a null OID as an echo of the unset DictionaryTerm (no-op)', () => {
      component.rule = makeRule({ FieldIDs: [{ OID: 5, Code: '', Name: 'F' }] });
      const spy = spyOn(component.treeChanged, 'emit');
      component.onSetValueDictLookupChange({ OID: undefined as any, Code: '', Name: '' });
      expect(component.actionGroup.get('DictionaryTerm')!.value).toBeNull();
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

    it('should be false when no focus field is selected', () => {
      component.rule = makeRule({ FieldIDs: [], Value: '' });
      expect(component.setValueValueMissing).toBeFalse();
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
      expect(component.actionFieldOptions).toBe(opts);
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
});
