import { EventEmitter, SimpleChange, SimpleChanges, NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { LogicBlockComponent } from './logic-block.component';
import { RulesTabService, LOGICAL_AND, RuleMessages } from 'src/cm-services/core/rules-tab.service';
import { AuthenticationService } from 'src/cm-services/public-api';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { DictTerm, Dictionary, FocusCriteriaDefnCriteria, MidasFunctions, RuleOperator, UserFormDefnRuleCondition } from 'projects/cm-midas-api';
import { signal } from '@angular/core';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { CMValidators } from 'src/cm-core/classes/validators';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, EMPTY, Subject } from 'rxjs';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeValueGroup(overrides: Record<string, any> = {}): FormGroup {
  return new FormGroup({
    UserEntered: new FormControl(overrides['UserEntered'] ?? ''),
    DictionaryTerm: new FormControl(overrides['DictionaryTerm'] ?? null),
    FieldTerm: new FormControl(overrides['FieldTerm'] ?? null),
    FieldID: new FormControl(overrides['FieldID'] ?? 0),
    ApplicationVariable: new FormControl(overrides['ApplicationVariable'] ?? null),
  });
}

function makeCondition(overrides: Record<string, any> = {}): FormGroup {
  return new FormGroup({
    FieldID: new FormControl(overrides['FieldID'] ?? 0),
    FieldTerm: new FormControl(overrides['FieldTerm'] ?? null),
    FieldType: new FormControl(overrides['FieldType'] ?? null),
    Operator: new FormControl(overrides['Operator'] ?? RuleOperator.Equal),
    IsValue: new FormControl(overrides['IsValue'] ?? true),
    LogicalOperator: new FormControl(overrides['LogicalOperator'] ?? LOGICAL_AND),
    GroupName: new FormControl(''),
    ExpandNode: new FormControl(true),
    Dictionary: new FormControl(overrides['Dictionary'] ?? null),
    ApplicationVariable: new FormControl(overrides['ApplicationVariable'] ?? null),
    SetItems: new FormControl(overrides['SetItems'] ?? null),
    Values: new FormArray(
      (overrides['Values'] ?? [{}]).map((v: any) => makeValueGroup(v))
    ),
    Conditions: new FormArray([]),
  });
}

function makeCriteria(
  fieldId: number,
  name: string,
  responseType: string = 'TEXT',
  extras: Record<string, any> = {}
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

describe('LogicBlockComponent', () => {
  let component: LogicBlockComponent;
  let fixture: ComponentFixture<LogicBlockComponent>;
  let svc: jasmine.SpyObj<RulesTabService>;
  let authSvc: jasmine.SpyObj<AuthenticationService>;
  let fieldTabSvc: jasmine.SpyObj<FieldTabService>;
  let formDefSvc: jasmine.SpyObj<FormDefinitionService>;
  let modalSvc: jasmine.SpyObj<BsModalService>;
  let onHideSubject: EventEmitter<unknown>;
  let globalOnHide: EventEmitter<unknown>;
  let modalRefStub: { content: { value: string }; hide: jasmine.Spy; onHide: EventEmitter<unknown> };

  /** Resolves the field-change confirm modal with the given button, mirroring the user clicking it. */
  function resolveConfirm(value: 'OK' | 'Cancel'): void {
    modalRefStub.content.value = value;
    onHideSubject.next(null);
  }

  beforeEach(async () => {
    svc = jasmine.createSpyObj<RulesTabService>('RulesTabService', [
      'getConditionFieldDomain',
      'getOperatorsForResponseType',
      'resolveResponseType',
      'getTypedComparisonFieldOptions',
      'toLocalFieldDict',
      'getFixedValueOptions',
      'getCategoricalValueOptions',
      'operatorNeedsNoValue',
      'operatorTakesList',
      'responseTypeHasComparisonChoice',
      'isUserRoleConditionField',
      'conditionValueKind',
      'fieldTermForId',
      'getOperatorLabel',
      'buildConditionValueGroup',
      'responseTypeHasFixedValueList',
      'resolveFieldDictionary',
      'getSubCriteriaOptions',
      'getBeginEndTerms',
    ], {
      condComparisonFields: signal<FocusCriteriaDefnCriteria[]>([]),
      condDictWorkId: signal<number>(0),
      revealErrorsTick: signal<number>(0),
    });

    svc.getConditionFieldDomain.and.returnValue([]);
    svc.getOperatorsForResponseType.and.returnValue([{ key: RuleOperator.Equal, text: 'Equal' }]);
    svc.resolveResponseType.and.returnValue('TEXT');
    svc.getTypedComparisonFieldOptions.and.returnValue([]);
    svc.toLocalFieldDict.and.returnValue({ Results: { Results: [], ColumnHeaders: ['Name'] } });
    svc.getFixedValueOptions.and.returnValue([]);
    svc.getCategoricalValueOptions.and.returnValue([]);
    svc.operatorNeedsNoValue.and.returnValue(false);
    svc.operatorTakesList.and.returnValue(false);
    svc.responseTypeHasComparisonChoice.and.returnValue(false);
    svc.isUserRoleConditionField.and.returnValue(false);
    svc.conditionValueKind.and.returnValue('text');
    svc.fieldTermForId.and.returnValue({ OID: 0, Code: '', Name: '' });
    svc.getOperatorLabel.and.returnValue('Equal');
    svc.buildConditionValueGroup.and.callFake(() => makeValueGroup());
    svc.responseTypeHasFixedValueList.and.returnValue(false);
    // Delegated to the real implementation rather than stubbed: the dictionary-resolution cascade moved into
    // the service (shared with the Set Value action picker), but these specs assert the *resolved* binding —
    // `[dictionary]` key vs. session-staged `DictLookupID` — which is the behaviour under test here. A
    // hand-stubbed return would assert only that the component forwards a value. The method is pure.
    svc.resolveFieldDictionary.and.callFake((fieldId, criteria, persisted) =>
      new RulesTabService().resolveFieldDictionary(fieldId, criteria, persisted)
    );

    // Pure: delegated to the real implementation so the specs assert the terms the picker offers.
    svc.getSubCriteriaOptions.and.callFake((fieldId, criteria) =>
      new RulesTabService().getSubCriteriaOptions(fieldId, criteria)
    );
    svc.getBeginEndTerms.and.callFake((fieldId, criteria) => new RulesTabService().getBeginEndTerms(fieldId, criteria));

    authSvc = jasmine.createSpyObj<AuthenticationService>('AuthenticationService', ['getSessionId']);
    (authSvc.getSessionId as jasmine.Spy).and.returnValue('SID123');

    fieldTabSvc = jasmine.createSpyObj<FieldTabService>('FieldTabService', [], {
      functionCode: 'FD' as MidasFunctions,
      workId: 42,
    });

    formDefSvc = jasmine.createSpyObj<FormDefinitionService>('FormDefinitionService', [
      'getUserFormDefnConditionNew',
    ]);
    formDefSvc.getUserFormDefnConditionNew.and.returnValue(EMPTY);

    // `onHideSubject` is the confirm modal's *own* `BsModalRef.onHide`; `globalOnHide` is the app-wide
    // `modalService.onHide`, kept separate so specs can prove an unrelated modal closing doesn't resolve it.
    onHideSubject = new EventEmitter<unknown>();
    globalOnHide = new EventEmitter<unknown>();
    modalRefStub = { content: { value: 'OK' }, hide: jasmine.createSpy('hide'), onHide: onHideSubject };
    modalSvc = jasmine.createSpyObj<BsModalService>('BsModalService', ['show'], { onHide: globalOnHide });
    modalSvc.show.and.returnValue(modalRefStub as never);

    await TestBed.configureTestingModule({
      imports: [LogicBlockComponent, ReactiveFormsModule],
      providers: [
        { provide: RulesTabService, useValue: svc },
        { provide: AuthenticationService, useValue: authSvc },
        { provide: FieldTabService, useValue: fieldTabSvc },
        { provide: FormDefinitionService, useValue: formDefSvc },
        { provide: BsModalService, useValue: modalSvc },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      // `CmCoreModule` (imported by the standalone component) brings `ModalModule.forRoot()`, whose real
      // `BsModalService` shadows the root-level mock above — override it everywhere so the confirm uses the spy.
      .overrideProvider(BsModalService, { useValue: modalSvc })
      .compileComponents();

    fixture = TestBed.createComponent(LogicBlockComponent);
    component = fixture.componentInstance;
    component.condition = makeCondition();
    component.criteria = [];
  });

  afterEach(() => fixture?.destroy());

  // =========================================================================
  // INITIAL STATE
  // =========================================================================

  describe('INITIAL STATE', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should default readOnly to false', () => {
      expect(component.readOnly).toBeFalse();
    });

    it('should default criteria to empty array', () => {
      expect(component.criteria).toEqual([]);
    });

    it('should default blockId to empty string', () => {
      expect(component.blockId).toBe('');
    });

    it('should default leadingLabel to empty string', () => {
      expect(component.leadingLabel).toBe('');
    });

    it('should expose comparison options with value and field', () => {
      expect(component.comparisonOptions.length).toBe(2);
      expect(component.comparisonOptions[0].key).toBe('value');
      expect(component.comparisonOptions[1].key).toBe('field');
    });
  });

  // =========================================================================
  // GETTERS — form accessors
  // =========================================================================

  describe('valuesArray getter', () => {
    it('should return the Values FormArray', () => {
      expect(component.valuesArray).toBeInstanceOf(FormArray);
    });

    it('should return falsy when condition is null', () => {
      component.condition = null as any;
      expect(component.valuesArray).toBeFalsy();
    });
  });

  describe('fieldTerm getter', () => {
    it('should return FieldTerm when it has OID', () => {
      component.condition = makeCondition({ FieldTerm: { OID: 5, Code: '', Name: 'F' } });
      expect(component.fieldTerm.OID).toBe(5);
    });

    it('should fall back to ApplicationVariable when FieldTerm has no OID', () => {
      component.condition = makeCondition({
        FieldTerm: null,
        ApplicationVariable: { OID: 10, Code: '', Name: 'AppVar' },
      });
      expect(component.fieldTerm.OID).toBe(10);
    });

    it('should backfill OID from effectiveFieldId when FieldTerm has name but OID=0', () => {
      component.condition = makeCondition({
        FieldID: 7,
        FieldTerm: { OID: 0, Code: '', Name: 'MyField' },
      });
      expect(component.fieldTerm.OID).toBe(7);
      expect(component.fieldTerm.Name).toBe('MyField');
    });

    it('should delegate to fieldTermForId when no term has a name', () => {
      component.condition = makeCondition({ FieldID: 3, FieldTerm: null });
      svc.fieldTermForId.and.returnValue({ OID: 3, Code: '', Name: 'Resolved' });
      expect(component.fieldTerm.Name).toBe('Resolved');
    });
  });

  // `cm-dictionary`'s `[value]` setter re-runs on every new reference and blanks the typed text for an
  // empty term, so the getter must hand back the same object while the resolved term is unchanged.
  describe('fieldTerm getter — stable reference', () => {
    beforeEach(() => {
      // A fresh object per call, exactly as the real `fieldTermForId` (`{ ...EMPTY_DICT }`) returns.
      svc.fieldTermForId.and.callFake(() => ({ OID: 0, Code: '', Name: '' }));
    });

    it('should return the same empty term reference across reads for a new condition', () => {
      component.condition = makeCondition();
      const first = component.fieldTerm;
      const second = component.fieldTerm;
      expect(second).toBe(first);
      expect(first).toEqual({ OID: 0, Code: '', Name: '' });
    });

    it('should return the same reference for an unchanged backfilled term', () => {
      component.condition = makeCondition({ FieldID: 7, FieldTerm: { OID: 0, Code: 'C', Name: 'MyField' } });
      const first = component.fieldTerm;
      expect(component.fieldTerm).toBe(first);
      expect(first.OID).toBe(7);
    });

    it('should return the same reference for a partial term missing Name and Code', () => {
      component.condition = makeCondition({ FieldTerm: { OID: 5 } });
      const first = component.fieldTerm;
      component.condition.get('FieldTerm')!.setValue({ OID: 5 });
      expect(component.fieldTerm).toBe(first);
    });

    it('should return the new term when the OID changes', () => {
      component.condition = makeCondition();
      const empty = component.fieldTerm;
      const picked = { OID: 9, Code: '', Name: 'Picked' };
      component.condition.get('FieldTerm')!.setValue(picked);
      expect(component.fieldTerm).not.toBe(empty);
      expect(component.fieldTerm).toBe(picked);
    });

    it('should return the new term when only the Name changes', () => {
      component.condition = makeCondition({ FieldTerm: { OID: 9, Code: '', Name: 'Before' } });
      const before = component.fieldTerm;
      const after = { OID: 9, Code: '', Name: 'After' };
      component.condition.get('FieldTerm')!.setValue(after);
      expect(component.fieldTerm).not.toBe(before);
      expect(component.fieldTerm).toBe(after);
    });

    it('should return the new term when only the Code changes', () => {
      component.condition = makeCondition({ FieldTerm: { OID: 9, Code: 'A', Name: 'F' } });
      const before = component.fieldTerm;
      const after = { OID: 9, Code: 'B', Name: 'F' };
      component.condition.get('FieldTerm')!.setValue(after);
      expect(component.fieldTerm).not.toBe(before);
      expect(component.fieldTerm).toBe(after);
    });

    it('should return a new empty reference after a field is cleared', () => {
      component.condition = makeCondition({ FieldTerm: { OID: 9, Code: '', Name: 'F' } });
      const picked = component.fieldTerm;
      component.condition.get('FieldTerm')!.setValue(null);
      const cleared = component.fieldTerm;
      expect(cleared).not.toBe(picked);
      expect(cleared.OID).toBe(0);
      expect(component.fieldTerm).toBe(cleared);
    });

    it('should tolerate an undefined resolved term', () => {
      svc.fieldTermForId.and.returnValue(undefined as unknown as DictTerm);
      component.condition = makeCondition();
      expect(component.fieldTerm).toBeUndefined();
      // With a cached empty term, an undefined resolution compares equal (all fields default) — no churn.
      svc.fieldTermForId.and.callFake(() => ({ OID: 0, Code: '', Name: '' }));
      const empty = component.fieldTerm;
      svc.fieldTermForId.and.returnValue(undefined as unknown as DictTerm);
      expect(component.fieldTerm).toBe(empty);
    });
  });

  describe('hasFieldSelected getter', () => {
    it('should return true when FieldID is set', () => {
      component.condition = makeCondition({ FieldID: 1 });
      expect(component.hasFieldSelected).toBeTrue();
    });

    it('should return true when ApplicationVariable has OID', () => {
      component.condition = makeCondition({ FieldID: 0, ApplicationVariable: { OID: 5, Code: '', Name: 'AV' } });
      expect(component.hasFieldSelected).toBeTrue();
    });

    it('should return false when no field id anywhere', () => {
      component.condition = makeCondition({ FieldID: 0 });
      expect(component.hasFieldSelected).toBeFalse();
    });
  });

  describe('needsNoValue getter', () => {
    it('should delegate to service', () => {
      svc.operatorNeedsNoValue.and.returnValue(true);
      expect(component.needsNoValue).toBeTrue();
    });
  });

  describe('takesList getter', () => {
    it('should delegate to service', () => {
      svc.operatorTakesList.and.returnValue(true);
      expect(component.takesList).toBeTrue();
    });
  });

  describe('hasComparisonChoice getter', () => {
    it('should delegate to service with the response type', () => {
      svc.responseTypeHasComparisonChoice.and.returnValue(true);
      expect(component.hasComparisonChoice).toBeTrue();
    });
  });

  describe('isUserRoleField getter', () => {
    it('should delegate to service', () => {
      svc.isUserRoleConditionField.and.returnValue(true);
      expect(component.isUserRoleField).toBeTrue();
    });
  });

  describe('operatorLabel getter', () => {
    it('should delegate to service', () => {
      svc.getOperatorLabel.and.returnValue('Not Equal');
      expect(component.operatorLabel).toBe('Not Equal');
    });
  });

  describe('condFunctionCode getter', () => {
    it('should return fieldTabService.functionCode', () => {
      expect(component.condFunctionCode).toBe('FD' as MidasFunctions);
    });
  });

  // =========================================================================
  // valueKind getter
  // =========================================================================

  describe('valueKind getter', () => {
    it('should return the kind from service', () => {
      svc.conditionValueKind.and.returnValue('date');
      expect(component.valueKind).toBe('date');
    });

    it('should return dictlookup for user-role field when kind is not none or field', () => {
      svc.conditionValueKind.and.returnValue('dictionary');
      svc.isUserRoleConditionField.and.returnValue(true);
      expect(component.valueKind).toBe('dictlookup');
    });

    it('should return none even for user-role field when kind is none', () => {
      svc.conditionValueKind.and.returnValue('none');
      svc.isUserRoleConditionField.and.returnValue(true);
      expect(component.valueKind).toBe('none');
    });

    it('should return field even for user-role field when kind is field', () => {
      svc.conditionValueKind.and.returnValue('field');
      svc.isUserRoleConditionField.and.returnValue(true);
      expect(component.valueKind).toBe('field');
    });
  });

  // =========================================================================
  // valueMissing / valuesMissing
  // =========================================================================

  describe('valueMissing', () => {
    it('should return true when value row is empty', () => {
      component.condition = makeCondition({ Values: [{}] });
      expect(component.valueMissing(0)).toBeTrue();
    });

    it('should return false when UserEntered has content', () => {
      component.condition = makeCondition({ Values: [{ UserEntered: 'yes' }] });
      expect(component.valueMissing(0)).toBeFalse();
    });

    it('should return false when DictionaryTerm has OID', () => {
      component.condition = makeCondition({ Values: [{ DictionaryTerm: { OID: 1, Code: 'C', Name: 'N' } }] });
      expect(component.valueMissing(0)).toBeFalse();
    });

    it('should return false when DictionaryTerm has Code', () => {
      component.condition = makeCondition({ Values: [{ DictionaryTerm: { OID: 0, Code: 'X', Name: '' } }] });
      expect(component.valueMissing(0)).toBeFalse();
    });

    it('should return false when FieldTerm has OID', () => {
      component.condition = makeCondition({ Values: [{ FieldTerm: { OID: 3, Code: '', Name: '' } }] });
      expect(component.valueMissing(0)).toBeFalse();
    });
  });

  describe('valuesMissing getter', () => {
    it('should return false when operator needs no value', () => {
      svc.operatorNeedsNoValue.and.returnValue(true);
      component.condition = makeCondition({ Values: [{}] });
      expect(component.valuesMissing).toBeFalse();
    });

    it('should return true when all values are empty', () => {
      svc.operatorNeedsNoValue.and.returnValue(false);
      component.condition = makeCondition({ Values: [{}] });
      expect(component.valuesMissing).toBeTrue();
    });

    it('should return false when at least one value has content', () => {
      svc.operatorNeedsNoValue.and.returnValue(false);
      component.condition = makeCondition({ Values: [{}, { UserEntered: 'x' }] });
      expect(component.valuesMissing).toBeFalse();
    });
  });

  describe('valueKindWord getter', () => {
    it('should return "value" when IsValue is true', () => {
      component.condition = makeCondition({ IsValue: true });
      expect(component.valueKindWord).toBe('value');
    });

    it('should return "field" when IsValue is false', () => {
      component.condition = makeCondition({ IsValue: false });
      expect(component.valueKindWord).toBe('field');
    });
  });

  describe('operatorValue getter', () => {
    it('should be null for the None sentinel (no condition picked)', () => {
      component.condition = makeCondition({ Operator: RuleOperator.None });
      expect(component.operatorValue).toBeNull();
    });

    it('should be null when the operator is empty', () => {
      component.condition = makeCondition({ Operator: '' });
      expect(component.operatorValue).toBeNull();
    });

    it('should pass a picked operator through', () => {
      component.condition = makeCondition({ Operator: RuleOperator.Equal });
      expect(component.operatorValue).toBe(RuleOperator.Equal);
    });
  });

  describe('valueLabel getter', () => {
    it('should read "Value" when comparing against a value', () => {
      component.condition = makeCondition({ IsValue: true });
      expect(component.valueLabel).toBe('Value');
    });

    it('should read "Field" when comparing against another field', () => {
      component.condition = makeCondition({ IsValue: false });
      expect(component.valueLabel).toBe('Field');
    });

    it('should pluralise for list operators', () => {
      svc.operatorTakesList.and.returnValue(true);
      component.condition = makeCondition({ IsValue: true });
      expect(component.valueLabel).toBe('Values');
      component.condition = makeCondition({ IsValue: false });
      expect(component.valueLabel).toBe('Fields');
    });
  });

  describe('valueFieldName getter', () => {
    it('should return FieldTerm name first', () => {
      component.condition = makeCondition({ FieldTerm: { OID: 1, Code: '', Name: 'FT' } });
      expect(component.valueFieldName).toBe('FT');
    });

    it('should fall back to ApplicationVariable name', () => {
      component.condition = makeCondition({
        FieldTerm: null,
        ApplicationVariable: { OID: 2, Code: '', Name: 'AV' },
      });
      expect(component.valueFieldName).toBe('AV');
    });
  });

  // =========================================================================
  // ngOnChanges
  // =========================================================================

  describe('ngOnChanges', () => {
    it('should rebuild picker domains when criteria changes', () => {
      const spy = spyOn<any>(component, 'rebuildPickerDomains').and.stub();
      component.ngOnChanges({ criteria: new SimpleChange([], [makeCriteria(1, 'F')], false) } as SimpleChanges);
      expect(spy).toHaveBeenCalled();
    });

    it('should rebuild picker domains when condition changes', () => {
      const spy = spyOn<any>(component, 'rebuildPickerDomains').and.stub();
      component.ngOnChanges({ condition: new SimpleChange(null, makeCondition(), false) } as SimpleChanges);
      expect(spy).toHaveBeenCalled();
    });

    it('should rebuild picker domains when eventType changes', () => {
      const spy = spyOn<any>(component, 'rebuildPickerDomains').and.stub();
      component.ngOnChanges({ eventType: new SimpleChange('', 'On Save', false) } as SimpleChanges);
      expect(spy).toHaveBeenCalled();
    });

    it('should not rebuild when unrelated input changes', () => {
      const spy = spyOn<any>(component, 'rebuildPickerDomains').and.stub();
      component.ngOnChanges({ readOnly: new SimpleChange(false, true, false) } as SimpleChanges);
      expect(spy).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // onOperatorChange
  // =========================================================================

  describe('onOperatorChange', () => {
    it('should return early when key is empty (echo guard)', () => {
      const spy = spyOn<any>(component.condition, 'markAsDirty');
      component.onOperatorChange('');
      expect(spy).not.toHaveBeenCalled();
    });

    it('should return early when key equals current operator', () => {
      component.condition = makeCondition({ Operator: RuleOperator.Equal });
      const spy = spyOn<any>(component.condition, 'markAsDirty');
      component.onOperatorChange(RuleOperator.Equal);
      expect(spy).not.toHaveBeenCalled();
    });

    it('should set the new operator value', () => {
      component.onOperatorChange(RuleOperator.NotEqual);
      expect(component.condition.get('Operator')!.value).toBe(RuleOperator.NotEqual);
    });

    it('should reset values when new operator needs no value', () => {
      svc.operatorNeedsNoValue.and.returnValue(true);
      component.onOperatorChange(RuleOperator.HasAnyValue);
      expect(component.valuesArray.length).toBe(1);
    });

    it('should collapse list to single value when switching from list to non-list operator', () => {
      component.condition = makeCondition({ Operator: RuleOperator.InList, Values: [{}, {}, {}] });
      svc.operatorTakesList.and.returnValue(false);
      component.onOperatorChange(RuleOperator.Equal);
      expect(component.valuesArray.length).toBe(1);
    });

    it('should mark condition dirty', () => {
      component.onOperatorChange(RuleOperator.GreaterThan);
      expect(component.condition.dirty).toBeTrue();
    });
  });

  // =========================================================================
  // onComparisonChange
  // =========================================================================

  describe('onComparisonChange', () => {
    it('should return early when value matches current IsValue (echo guard)', () => {
      component.condition = makeCondition({ IsValue: true });
      const spy = spyOn<any>(component.condition, 'markAsDirty');
      component.onComparisonChange(true);
      expect(spy).not.toHaveBeenCalled();
    });

    it('should set IsValue and reset values on a genuine switch', () => {
      component.condition = makeCondition({ IsValue: true });
      component.onComparisonChange(false);
      expect(component.condition.get('IsValue')!.value).toBeFalse();
      expect(component.condition.dirty).toBeTrue();
    });
  });

  // =========================================================================
  // onFieldChange
  // =========================================================================

  describe('onFieldChange', () => {
    it('should return early when the picked field echoes the held field (id match)', () => {
      component.condition = makeCondition({ FieldID: 5, FieldTerm: { OID: 5, Code: '', Name: 'F' } });
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(5, 'F')]);
      const spy = spyOn<any>(component.condition, 'markAsDirty');
      component.onFieldChange({ OID: 5, Code: '', Name: 'F' });
      expect(spy).not.toHaveBeenCalled();
    });

    it('should apply a genuine pick without a confirm when the condition is unconfigured', () => {
      // No operator and no values → nothing to lose, so the field changes silently (no modal).
      component.condition = makeCondition({ FieldID: 0, Operator: RuleOperator.None, Values: [{}] });
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(10, 'NewField', 'DATE')]);
      svc.getOperatorsForResponseType.and.returnValue([{ key: RuleOperator.Equal, text: 'Equal' }]);

      component.onFieldChange({ OID: 10, Code: '', Name: 'NewField' });

      expect(modalSvc.show).not.toHaveBeenCalled();
      expect(component.condition.get('FieldID')!.value).toBe(10);
      expect((component.condition.get('FieldTerm')!.value as DictTerm).Name).toBe('NewField');
      expect(component.condition.dirty).toBeTrue();
    });

    it('should confirm before changing the field of a configured condition, and apply on OK', () => {
      // Operator + a value → configured, so the field change must be confirmed first.
      component.condition = makeCondition({ FieldID: 3, FieldTerm: { OID: 3, Code: '', Name: 'Old' }, Values: [{ UserEntered: 'old' }] });
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(3, 'Old'), makeCriteria(10, 'New')]);
      svc.getOperatorsForResponseType.and.returnValue([{ key: RuleOperator.Equal, text: 'Equal' }]);

      component.onFieldChange({ OID: 10, Code: '', Name: 'New' });
      expect(modalSvc.show).toHaveBeenCalled();
      // Not applied until the user confirms.
      expect(component.condition.get('FieldID')!.value).toBe(3);

      resolveConfirm('OK');

      expect(component.condition.get('FieldID')!.value).toBe(10);
      expect((component.condition.get('FieldTerm')!.value as DictTerm).Name).toBe('New');
      // Values cleared and the operator blanked so a new Condition must be picked.
      expect(component.valuesArray.length).toBe(1);
      expect(component.valuesArray.at(0).get('UserEntered')!.value).toBe('');
      expect(component.condition.get('Operator')!.value).toBe(RuleOperator.None);
    });

    it('should leave the field, operator and values intact when the confirm is cancelled', () => {
      component.condition = makeCondition({ FieldID: 3, FieldTerm: { OID: 3, Code: '', Name: 'Old' }, Values: [{ UserEntered: 'old' }] });
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(3, 'Old'), makeCriteria(10, 'New')]);
      const revertSpy = spyOn<any>(component, 'revertFieldPick').and.callThrough();

      component.onFieldChange({ OID: 10, Code: '', Name: 'New' });
      resolveConfirm('Cancel');

      expect(revertSpy).toHaveBeenCalled();
      expect(component.condition.get('FieldID')!.value).toBe(3);
      expect(component.condition.get('Operator')!.value).toBe(RuleOperator.Equal);
      expect(component.valuesArray.at(0).get('UserEntered')!.value).toBe('old');
    });

    it('should not resolve the confirm when an unrelated modal fires the global modalService.onHide', () => {
      component.condition = makeCondition({ FieldID: 3, FieldTerm: { OID: 3, Code: '', Name: 'Old' }, Values: [{ UserEntered: 'old' }] });
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(3, 'Old'), makeCriteria(10, 'New')]);
      const revertSpy = spyOn<any>(component, 'revertFieldPick').and.callThrough();
      const applySpy = spyOn<any>(component, 'applyFieldChange').and.callThrough();

      component.onFieldChange({ OID: 10, Code: '', Name: 'New' });
      modalRefStub.content.value = 'Cancel';
      globalOnHide.next(null);

      // Still pending — neither reverted nor applied, and the confirm modal wasn't closed.
      expect(revertSpy).not.toHaveBeenCalled();
      expect(applySpy).not.toHaveBeenCalled();
      expect(modalRefStub.hide).not.toHaveBeenCalled();

      // The confirm's own hide still resolves it.
      resolveConfirm('OK');
      expect(applySpy).toHaveBeenCalled();
      expect(component.condition.get('FieldID')!.value).toBe(10);
    });

    it('should warn that the Field is mandatory and restore it when a held field is cleared', () => {
      component.eventType = 'On Save';
      component.condition = makeCondition({ FieldID: 3, FieldTerm: { OID: 3, Code: '', Name: 'Old' }, Values: [{ UserEntered: 'old' }] });
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(3, 'Old')]);
      const revertSpy = spyOn<any>(component, 'revertFieldPick').and.callThrough();
      const applySpy = spyOn<any>(component, 'applyFieldChange');

      component.onFieldChange({ OID: 0, Code: '', Name: '' });

      expect(modalSvc.show).toHaveBeenCalledTimes(1);
      const opts = modalSvc.show.calls.mostRecent().args[1] as { initialState: { message: string; responseButtons: unknown[] } };
      expect(opts.initialState.message).toBe(RuleMessages.condFieldMandatoryDelete);
      expect(opts.initialState.responseButtons.length).toBe(1);
      expect(revertSpy).not.toHaveBeenCalled();

      resolveConfirm('OK');

      expect(revertSpy).toHaveBeenCalled();
      expect(applySpy).not.toHaveBeenCalled();
      expect(component.condition.get('FieldID')!.value).toBe(3);
      expect(component.valuesArray.at(0).get('UserEntered')!.value).toBe('old');
    });

    it('should restore a cleared held field without the warning when the rule event is not On Save / On Load/Change', () => {
      component.eventType = '';
      component.condition = makeCondition({ FieldID: 3, FieldTerm: { OID: 3, Code: '', Name: 'Old' }, Values: [{ UserEntered: 'old' }] });
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(3, 'Old')]);
      const revertSpy = spyOn<any>(component, 'revertFieldPick').and.callThrough();

      component.onFieldChange({ OID: 0, Code: '', Name: '' });

      expect(modalSvc.show).not.toHaveBeenCalled();
      expect(revertSpy).toHaveBeenCalled();
      expect(component.condition.get('FieldID')!.value).toBe(3);
    });

    it('should tear down the pending confirm subscription when the component is destroyed', () => {
      component.condition = makeCondition({ FieldID: 3, FieldTerm: { OID: 3, Code: '', Name: 'Old' }, Values: [{ UserEntered: 'old' }] });
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(3, 'Old'), makeCriteria(10, 'New')]);
      const applySpy = spyOn<any>(component, 'applyFieldChange').and.callThrough();

      component.onFieldChange({ OID: 10, Code: '', Name: 'New' });
      fixture.destroy();
      resolveConfirm('OK');

      expect(applySpy).not.toHaveBeenCalled();
    });

    it('should keep the Condition/Value mandatory errors after a blocked Done, when only the field is picked', () => {
      // Done on an empty rule marks everything touched, so Field name, Condition and Value all show
      // "Required". Picking a Field name must clear ONLY the field's own error — the operator and value are
      // still empty, so un-touching them here made their errors vanish while the controls stayed blank.
      component.condition = makeCondition({ FieldID: 0, Operator: RuleOperator.None, Values: [{}] });
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(10, 'NewField', 'DATE')]);
      svc.getOperatorsForResponseType.and.returnValue([{ key: RuleOperator.Equal, text: 'Equal' }]);
      component.condition.markAllAsTouched();
      component.valuesArray.markAsTouched();

      component.onFieldChange({ OID: 10, Code: '', Name: 'NewField' });

      expect(component.hasFieldSelected).toBeTrue();
      expect(component.operatorMissing).toBeTrue();
      expect(component.condition.get('Operator')!.touched).toBeTrue();
      expect(component.valuesMissing).toBeTrue();
      expect(component.valuesArray.touched).toBeTrue();
    });

    it('should leave the Condition/Value untouched on a first pick when Done was never attempted', () => {
      component.condition = makeCondition({ FieldID: 0, Operator: RuleOperator.None, Values: [{}] });
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(10, 'NewField', 'DATE')]);
      svc.getOperatorsForResponseType.and.returnValue([{ key: RuleOperator.Equal, text: 'Equal' }]);

      component.onFieldChange({ OID: 10, Code: '', Name: 'NewField' });

      expect(component.condition.get('Operator')!.touched).toBeFalse();
      expect(component.valuesArray.touched).toBeFalse();
    });
  });

  // =========================================================================
  // onValueFieldChange
  // =========================================================================

  describe('onValueFieldChange — Database Appvar target (legacy OID > 49999 split)', () => {
    it('should store an appvar pick in ApplicationVariable and clear FieldTerm/FieldID', () => {
      component.condition = makeCondition({ Values: [{ FieldID: 0 }] });
      svc.getConditionFieldDomain.and.returnValue([]);
      component.onValueFieldChange(0, { OID: 50012, Code: '', Name: 'PATIENT:AGE' });
      const g = component.valuesArray.at(0) as FormGroup;
      expect(g.get('ApplicationVariable')!.value).toEqual({ OID: 50012, Code: '', Name: 'PATIENT:AGE' });
      expect(g.get('FieldTerm')!.value).toBeNull();
      expect(g.get('FieldID')!.value).toBe(0);
    });

    it('should clear a stale ApplicationVariable when a regular field is picked', () => {
      component.condition = makeCondition({
        Values: [{ FieldID: 0, ApplicationVariable: { OID: 50012, Code: '', Name: 'PATIENT:AGE' } }],
      });
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(7, 'VF')]);
      component.onValueFieldChange(0, { OID: 7, Code: '', Name: 'VF' });
      const g = component.valuesArray.at(0) as FormGroup;
      expect(g.get('FieldID')!.value).toBe(7);
      expect(g.get('FieldTerm')!.value?.OID).toBe(7);
      expect(g.get('ApplicationVariable')!.value).toBeNull();
    });

    it('should treat a re-bind of the held appvar as an echo', () => {
      component.condition = makeCondition({
        Values: [{ FieldID: 0, ApplicationVariable: { OID: 50012, Code: '', Name: 'PATIENT:AGE' } }],
      });
      svc.getConditionFieldDomain.and.returnValue([]);
      const spy = spyOn<any>(component.condition, 'markAsDirty');
      component.onValueFieldChange(0, { OID: 50012, Code: '', Name: 'PATIENT:AGE' });
      expect(spy).not.toHaveBeenCalled();
    });
  });

  describe('onValueFieldChange', () => {
    it('should return early when fieldId matches existing (echo guard)', () => {
      component.condition = makeCondition({ Values: [{ FieldID: 5, FieldTerm: { OID: 5, Code: '', Name: 'F' } }] });
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(5, 'F')]);
      const spy = spyOn<any>(component.condition, 'markAsDirty');
      component.onValueFieldChange(0, { OID: 5, Code: '', Name: 'F' });
      expect(spy).not.toHaveBeenCalled();
    });

    it('should set FieldID and FieldTerm on a genuine pick', () => {
      component.condition = makeCondition({ Values: [{ FieldID: 0 }] });
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(7, 'VF')]);

      component.onValueFieldChange(0, { OID: 7, Code: '', Name: 'VF' });

      const group = component.valuesArray.at(0) as FormGroup;
      expect(group.get('FieldID')!.value).toBe(7);
      expect((group.get('FieldTerm')!.value as DictTerm).Name).toBe('VF');
    });
  });

  // =========================================================================
  // onSelectValueChange
  // =========================================================================

  describe('onSelectValueChange', () => {
    it('should return early when key is empty (echo guard)', () => {
      component.condition = makeCondition({ Values: [{ UserEntered: 'Yes' }] });
      const spy = spyOn<any>(component.condition, 'markAsDirty');
      component.onSelectValueChange(0, '');
      expect(spy).not.toHaveBeenCalled();
    });

    it('should return early when key equals current value', () => {
      component.condition = makeCondition({ Values: [{ UserEntered: 'Yes' }] });
      const spy = spyOn<any>(component.condition, 'markAsDirty');
      component.onSelectValueChange(0, 'Yes');
      expect(spy).not.toHaveBeenCalled();
    });

    it('should set UserEntered on a genuine pick', () => {
      component.condition = makeCondition({ Values: [{ UserEntered: 'Yes' }] });
      component.onSelectValueChange(0, 'No');
      expect((component.valuesArray.at(0) as FormGroup).get('UserEntered')!.value).toBe('No');
      expect(component.condition.dirty).toBeTrue();
    });
  });

  describe('selectValueKey', () => {
    it('should return the UserEntered value as a string', () => {
      component.condition = makeCondition({ Values: [{ UserEntered: 'True' }] });
      expect(component.selectValueKey(0)).toBe('True');
    });

    it('should return empty string when UserEntered is null', () => {
      component.condition = makeCondition({ Values: [{ UserEntered: null }] });
      expect(component.selectValueKey(0)).toBe('');
    });
  });

  // =========================================================================
  // onDictLocalValueChange / onDictLookupValueChange
  // =========================================================================

  describe('onDictLocalValueChange', () => {
    it('should return early when code matches held code (echo guard)', () => {
      component.condition = makeCondition({
        Values: [{ DictionaryTerm: { OID: 0, Code: 'X', Name: 'Val' } }],
      });
      const spy = spyOn<any>(component.condition, 'markAsDirty');
      component.onDictLocalValueChange(0, { OID: 1, Code: 'X', Name: 'Val' });
      expect(spy).not.toHaveBeenCalled();
    });

    it('should write the legacy FieldTerm/FieldID/UserEntered slots and clear DictionaryTerm on a genuine pick', () => {
      // Legacy RADIO GROUP / CATEGORICAL save (UserFormDefinition.vb:15289-15300 / :15032-15080).
      component['categoricalValueOptions'] = [{ key: 'NEW', text: 'NEW', id: '7' }];
      component.condition = makeCondition({
        Values: [{ DictionaryTerm: { OID: 0, Code: 'OLD', Name: 'OLD' }, UserEntered: 'old' }],
      });
      component.onDictLocalValueChange(0, { OID: 1, Code: 'NEW', Name: 'New Val' });
      const group = component.valuesArray.at(0) as FormGroup;
      expect(group.get('FieldTerm')!.value).toEqual({ OID: 7, Code: '', Name: 'NEW' });
      expect(group.get('FieldID')!.value).toBe(7);
      expect(group.get('UserEntered')!.value).toBe('NEW');
      expect(group.get('DictionaryTerm')!.value).toBeNull();
    });

    it('should persist FieldTerm.OID/FieldID as 0 when the option carries no id', () => {
      component['categoricalValueOptions'] = [{ key: 'NEW', text: 'NEW' }];
      component.condition = makeCondition({ Values: [{}] });
      component.onDictLocalValueChange(0, { OID: 1, Code: 'NEW', Name: 'NEW' });
      const group = component.valuesArray.at(0) as FormGroup;
      expect((group.get('FieldTerm')!.value as DictTerm).OID).toBe(0);
      expect(group.get('FieldID')!.value).toBe(0);
      expect(group.get('UserEntered')!.value).toBe('NEW');
    });

    it('should treat a legacy-saved FieldTerm value as held (echo guard)', () => {
      component.condition = makeCondition({
        Values: [{ FieldTerm: { OID: 7, Code: '', Name: '50' }, UserEntered: '50' }],
      });
      const spy = spyOn<any>(component.condition, 'markAsDirty');
      component.onDictLocalValueChange(0, { OID: 1, Code: '50', Name: '50' });
      expect(spy).not.toHaveBeenCalled();
    });

    it('should mark the condition dirty on a genuine pick', () => {
      component.condition = makeCondition({ Values: [{}] });
      const spy = spyOn<any>(component.condition, 'markAsDirty');
      component.onDictLocalValueChange(0, { OID: 1, Code: 'NEW', Name: 'NEW' });
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('onDictLookupValueChange', () => {
    it('should return early when OID and Name match held value (echo guard)', () => {
      component.condition = makeCondition({
        Values: [{ DictionaryTerm: { OID: 5, Code: '', Name: 'Role' } }],
      });
      const spy = spyOn<any>(component.condition, 'markAsDirty');
      component.onDictLookupValueChange(0, { OID: 5, Code: '', Name: 'Role' });
      expect(spy).not.toHaveBeenCalled();
    });

    it('should set DictionaryTerm on a genuine pick', () => {
      component.condition = makeCondition({ Values: [{ DictionaryTerm: null }] });
      component.onDictLookupValueChange(0, { OID: 8, Code: '', Name: 'NewRole' });
      const term = (component.valuesArray.at(0) as FormGroup).get('DictionaryTerm')!.value as DictTerm;
      expect(term.OID).toBe(8);
      expect(term.Name).toBe('NewRole');
    });
  });

  // =========================================================================
  // COMBINED DATE/TIME helpers
  // =========================================================================

  describe('dateTimeDatePart / dateTimeTimePart', () => {
    it('should split on #', () => {
      component.condition = makeCondition({ Values: [{ UserEntered: '2024-01-01#14:30' }] });
      expect(component.dateTimeDatePart(0)).toBe('2024-01-01');
      expect(component.dateTimeTimePart(0)).toBe('14:30');
    });

    it('should treat value without # as date-only', () => {
      component.condition = makeCondition({ Values: [{ UserEntered: '2024-01-01' }] });
      expect(component.dateTimeDatePart(0)).toBe('2024-01-01');
      expect(component.dateTimeTimePart(0)).toBe('');
    });
  });

  describe('onDateTimeDateChange / onDateTimeTimeChange', () => {
    it('should preserve time part when date changes', () => {
      component.condition = makeCondition({ Values: [{ UserEntered: '2024-01-01#14:30' }] });
      component.onDateTimeDateChange(0, '2025-06-15');
      expect((component.valuesArray.at(0) as FormGroup).get('UserEntered')!.value).toBe('2025-06-15#14:30');
    });

    it('should preserve date part when time changes', () => {
      component.condition = makeCondition({ Values: [{ UserEntered: '2024-01-01#14:30' }] });
      component.onDateTimeTimeChange(0, '09:00');
      expect((component.valuesArray.at(0) as FormGroup).get('UserEntered')!.value).toBe('2024-01-01#09:00');
    });

    it('should clear to empty when both parts are empty', () => {
      component.condition = makeCondition({ Values: [{ UserEntered: '#' }] });
      component.onDateTimeDateChange(0, '');
      expect((component.valuesArray.at(0) as FormGroup).get('UserEntered')!.value).toBe('');
    });
  });

  // =========================================================================
  // ELAPSED helpers
  // =========================================================================

  describe('elapsedPart1Label / elapsedPart2Label getters', () => {
    it('should return Hours/Minutes for elapsedtime', () => {
      svc.conditionValueKind.and.returnValue('elapsedtime');
      expect(component.elapsedPart1Label).toBe('Hours');
      expect(component.elapsedPart2Label).toBe('Minutes');
    });

    it('should return Days/Hours for elapsedcombined', () => {
      svc.conditionValueKind.and.returnValue('elapsedcombined');
      expect(component.elapsedPart1Label).toBe('Days');
      expect(component.elapsedPart2Label).toBe('Hours');
    });
  });

  // =========================================================================
  // addValue / removeValue
  // =========================================================================

  describe('addValue', () => {
    it('should push a new value group', () => {
      component.condition = makeCondition({ Values: [{}] });
      const before = component.valuesArray.length;
      component.addValue();
      expect(component.valuesArray.length).toBe(before + 1);
      expect(component.condition.dirty).toBeTrue();
    });
  });

  describe('removeValue', () => {
    it('should remove value at index when more than one exists', () => {
      component.condition = makeCondition({ Values: [{}, {}] });
      component.removeValue(0);
      expect(component.valuesArray.length).toBe(1);
    });

    it('should not remove the last remaining value', () => {
      component.condition = makeCondition({ Values: [{}] });
      component.removeValue(0);
      expect(component.valuesArray.length).toBe(1);
    });
  });

  // =========================================================================
  // valuePills getter (read-only summary)
  // =========================================================================

  describe('valuePills getter', () => {
    it('should return pills from UserEntered values', () => {
      component.condition = makeCondition({ IsValue: true, Values: [{ UserEntered: 'test' }] });
      const pills = component.valuePills;
      expect(pills.length).toBe(1);
      expect(pills[0].text).toBe('test');
      expect(pills[0].treatment).toBe('value');
    });

    it('should use field treatment when IsValue is false', () => {
      component.condition = makeCondition({
        IsValue: false,
        Values: [{ FieldTerm: { OID: 1, Code: '', Name: 'FieldRef' } }],
      });
      const pills = component.valuePills;
      expect(pills[0].treatment).toBe('field');
    });

    it('should filter out empty pills', () => {
      component.condition = makeCondition({ Values: [{ UserEntered: '' }] });
      expect(component.valuePills.length).toBe(0);
    });

    it('should prefer FieldTerm.Name then DictionaryTerm.Name then UserEntered', () => {
      component.condition = makeCondition({
        Values: [{ FieldTerm: { OID: 1, Code: '', Name: 'FN' }, DictionaryTerm: { OID: 2, Code: '', Name: 'DN' }, UserEntered: 'UE' }],
      });
      expect(component.valuePills[0].text).toBe('FN');
    });
  });

  // =========================================================================
  // fieldLabel getter
  // =========================================================================

  describe('fieldLabel getter', () => {
    it('should return FieldTerm Name when available', () => {
      component.condition = makeCondition({ FieldTerm: { OID: 1, Code: '', Name: 'Direct' } });
      expect(component.fieldLabel).toBe('Direct');
    });

    it('should fall back to resolved fieldTerm name', () => {
      component.condition = makeCondition({ FieldID: 3, FieldTerm: null });
      svc.fieldTermForId.and.returnValue({ OID: 3, Code: '', Name: 'Resolved' });
      expect(component.fieldLabel).toBe('Resolved');
    });
  });

  // =========================================================================
  // Value picker restricted to the field's Selected terms (SubCriteria)
  // =========================================================================

  describe('SubCriteria value list (Customize row → Selected)', () => {
    const selected = [
      { SubCriteria: { OID: 11, Code: '', Name: 'Fall' } },
      { SubCriteria: { OID: 12, Code: '', Name: 'Burn' } },
    ];

    beforeEach(() => {
      svc.conditionValueKind.and.returnValue('dictlookup');
      component.condition = makeCondition({ FieldID: 7 });
    });

    it('uses a local list of exactly the Selected terms when the field declares them', () => {
      svc.getConditionFieldDomain.and.returnValue([
        makeCriteria(7, 'Event Type', 'SELECT SINGLE', { DictTermsToUse: 'Selected', SubCriteria: selected }),
      ]);
      expect(component.valueUsesSubCriteriaList).toBeTrue();
      expect(component.valueSubCriteriaDict.Results!.Results).toEqual([
        { OID: 11, Code: '', Name: 'Fall' },
        { OID: 12, Code: '', Name: 'Burn' },
      ]);
    });

    it('keeps the live whole-dictionary lookup when the field declares no SubCriteria (All)', () => {
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(7, 'Event Type', 'SELECT SINGLE')]);
      expect(component.valueUsesSubCriteriaList).toBeFalse();
    });

    it('ignores blank (OID 0) SubCriteria rows left by switching back to All', () => {
      svc.getConditionFieldDomain.and.returnValue([
        makeCriteria(7, 'Event Type', 'SELECT SINGLE', { SubCriteria: [{ SubCriteria: {} }] }),
      ]);
      expect(component.valueUsesSubCriteriaList).toBeFalse();
    });

    it('does not apply to a non-dictlookup value editor', () => {
      svc.conditionValueKind.and.returnValue('field');
      svc.getConditionFieldDomain.and.returnValue([
        makeCriteria(7, 'Event Type', 'SELECT SINGLE', { SubCriteria: selected }),
      ]);
      expect(component.valueUsesSubCriteriaList).toBeFalse();
    });

    it('never restricts the Current User and Role system field', () => {
      svc.isUserRoleConditionField.and.returnValue(true);
      svc.getConditionFieldDomain.and.returnValue([
        makeCriteria(7, 'Current User and Role', 'SELECT SINGLE', { SubCriteria: selected }),
      ]);
      expect(component.valueUsesSubCriteriaList).toBeFalse();
    });

    it('writes a picked term to DictionaryTerm, the slot the live lookup writes', () => {
      component.onDictLookupValueChange(0, { OID: 12, Code: '', Name: 'Burn' });
      expect(component.valuesArray.at(0).get('DictionaryTerm')!.value).toEqual({ OID: 12, Code: '', Name: 'Burn' });
    });
  });

  // =========================================================================
  // categoricalValueDict getter
  // =========================================================================

  describe('Begin/End pinned terms (Customize row → Begin/End)', () => {
    const beginEnd = {
      DictTermsToUse: 'BeginEnd',
      SubCriteriaBeginWith: [{ SubCriteriaBeginWith: { OID: 11, Code: '', Name: 'Fall' } }],
      SubCriteriaEndWith: [{ SubCriteriaEndWith: { OID: 19, Code: '', Name: 'Other' } }],
    };

    beforeEach(() => {
      svc.conditionValueKind.and.returnValue('dictlookup');
      component.condition = makeCondition({ FieldID: 7 });
    });

    it('should pin Begin With terms first and End With terms last, keeping the whole-dictionary lookup', () => {
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(7, 'Event Type', 'SELECT SINGLE', beginEnd)]);
      expect(component.valueUsesSubCriteriaList).toBeFalse();
      expect(component.valueLeadingTerms).toEqual([{ OID: 11, Code: '', Name: 'Fall' }]);
      expect(component.valueTrailingTerms).toEqual([{ OID: 19, Code: '', Name: 'Other' }]);
    });

    it('should keep the same array reference while the terms are unchanged', () => {
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(7, 'Event Type', 'SELECT SINGLE', beginEnd)]);
      expect(component.valueLeadingTerms).toBe(component.valueLeadingTerms);
    });

    it('should not rebuild the terms on repeat reads of the same criteria', () => {
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(7, 'Event Type', 'SELECT SINGLE', beginEnd)]);
      component.valueLeadingTerms;
      component.valueTrailingTerms;
      component.valueLeadingTerms;
      expect(svc.getBeginEndTerms).toHaveBeenCalledTimes(1);
    });

    it('should rebuild the terms when the field gets a new Begin With list', () => {
      const row = makeCriteria(7, 'Event Type', 'SELECT SINGLE', beginEnd);
      svc.getConditionFieldDomain.and.callFake(() => [row]);
      expect(component.valueLeadingTerms.map((t) => t.Name)).toEqual(['Fall']);

      row.SubCriteriaBeginWith = [{ SubCriteriaBeginWith: { OID: 12, Code: '', Name: 'Burn' } }];
      expect(component.valueLeadingTerms.map((t) => t.Name)).toEqual(['Burn']);
    });

    it('should pin nothing for a field not using Begin/End', () => {
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(7, 'Event Type', 'SELECT SINGLE')]);
      expect(component.valueLeadingTerms).toEqual([]);
      expect(component.valueTrailingTerms).toEqual([]);
    });

    it('should pin nothing for the Current User and Role system field', () => {
      svc.isUserRoleConditionField.and.returnValue(true);
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(7, 'Current User and Role', 'SELECT SINGLE', beginEnd)]);
      expect(component.valueLeadingTerms).toEqual([]);
    });
  });

  describe('categoricalValueDict getter', () => {
    it('should wrap categoricalValueOptions with synthetic OIDs starting at 1', () => {
      component['categoricalValueOptions'] = [
        { key: 'A', text: 'Alpha' },
        { key: 'B', text: 'Beta' },
      ];
      const dict = component.categoricalValueDict;
      expect(dict.Results!.Results!.length).toBe(2);
      expect(dict.Results!.Results![0].OID).toBe(1);
      expect(dict.Results!.Results![1].OID).toBe(2);
    });
  });

  // =========================================================================
  // dictLocalValueTerm
  // =========================================================================

  describe('dictLocalValueTerm', () => {
    it('should return empty term when DictionaryTerm has no code', () => {
      component.condition = makeCondition({ Values: [{ DictionaryTerm: null }] });
      expect(component.dictLocalValueTerm(0).OID).toBe(0);
    });

    it('should return term with synthetic OID matching the options index', () => {
      component['categoricalValueOptions'] = [{ key: 'X', text: 'XVal' }];
      component.condition = makeCondition({
        Values: [{ DictionaryTerm: { OID: 0, Code: 'X', Name: 'XVal' } }],
      });
      const term = component.dictLocalValueTerm(0);
      expect(term.OID).toBe(1);
      expect(term.Code).toBe('X');
    });

    it('should resolve the value from FieldTerm.Name (legacy load slot, UserFormDefinition.vb:16571-16575)', () => {
      component['categoricalValueOptions'] = [
        { key: '25', text: '25', id: '1' },
        { key: '50', text: '50', id: '2' },
      ];
      component.condition = makeCondition({
        Values: [{ FieldTerm: { OID: 2, Code: '', Name: '50' }, UserEntered: '50', FieldID: 2 }],
      });
      const term = component.dictLocalValueTerm(0);
      expect(term).toEqual({ OID: 2, Code: '50', Name: '50' });
    });

    it('should fall back to UserEntered when FieldTerm is absent', () => {
      component['categoricalValueOptions'] = [{ key: '50', text: '50' }];
      component.condition = makeCondition({ Values: [{ UserEntered: '50' }] });
      expect(component.dictLocalValueTerm(0).Code).toBe('50');
      expect(component.dictLocalValueTerm(0).OID).toBe(1);
    });

    it('should prefer FieldTerm.Name over a stale DictionaryTerm.Code', () => {
      component['categoricalValueOptions'] = [
        { key: 'OLD', text: 'OLD' },
        { key: 'NEW', text: 'NEW' },
      ];
      component.condition = makeCondition({
        Values: [{ FieldTerm: { OID: 0, Code: '', Name: 'NEW' }, DictionaryTerm: { OID: 0, Code: 'OLD', Name: 'OLD' } }],
      });
      expect(component.dictLocalValueTerm(0).Code).toBe('NEW');
    });

    it('should round-trip: a pick followed by a reload of the saved slots renders the same value', () => {
      component['categoricalValueOptions'] = [{ key: '50', text: '50', id: '9' }];
      component.condition = makeCondition({ Values: [{}] });
      component.onDictLocalValueChange(0, { OID: 1, Code: '50', Name: '50' });
      const saved = (component.valuesArray.at(0) as FormGroup).getRawValue();
      // Reopen: only the members legacy persists survive — DictionaryTerm is not round-tripped.
      component.condition = makeCondition({
        Values: [{ FieldTerm: saved.FieldTerm, UserEntered: saved.UserEntered, FieldID: saved.FieldID }],
      });
      expect(component.dictLocalValueTerm(0).Name).toBe('50');
    });
  });

  // =========================================================================
  // condDictLookupID signal
  // =========================================================================

  describe('condDictLookupID', () => {
    it('should return empty when condDictWorkId is 0', () => {
      expect(component.condDictLookupID()).toBe('');
    });
  });

  // =========================================================================
  // validationError
  // =========================================================================

  describe('validationError', () => {
    it('should return empty string for null field', () => {
      expect(component.validationError(null)).toBe('');
    });

    it('should return a string for a field with errors', () => {
      const control = new FormControl('');
      control.setErrors({ required: true });
      control.markAsTouched();
      const result = component.validationError(control);
      expect(typeof result).toBe('string');
    });
  });

  // =========================================================================
  // valueFieldTerm
  // =========================================================================

  describe('valueFieldTerm — reload fallbacks', () => {
    it('should read back an appvar target from ApplicationVariable', () => {
      component.condition = makeCondition({
        Values: [{ FieldTerm: null, FieldID: 0, ApplicationVariable: { OID: 50012, Code: '', Name: 'PATIENT:AGE' } }],
      });
      expect(component.valueFieldTerm(0)).toEqual({ OID: 50012, Code: '', Name: 'PATIENT:AGE' });
    });

    it('should resolve the name by id when FieldTerm comes back with an OID but a blank Name', () => {
      component.condition = makeCondition({ Values: [{ FieldTerm: { OID: 5, Code: '', Name: '' }, FieldID: 5 }] });
      svc.fieldTermForId.and.returnValue({ OID: 5, Code: '', Name: 'Resolved' });
      expect(component.valueFieldTerm(0).Name).toBe('Resolved');
      expect(svc.fieldTermForId).toHaveBeenCalledWith(5, component.valueFieldOptions);
    });
  });

  describe('valueMissing — appvar target', () => {
    it('should count an ApplicationVariable value as present', () => {
      component.condition = makeCondition({
        Values: [{ ApplicationVariable: { OID: 50012, Code: '', Name: 'PATIENT:AGE' } }],
      });
      expect(component.valueMissing(0)).toBeFalse();
    });
  });

  describe('valueFieldTerm', () => {
    it('should return term when it has OID', () => {
      component.condition = makeCondition({
        Values: [{ FieldTerm: { OID: 5, Code: '', Name: 'VF' }, FieldID: 5 }],
      });
      expect(component.valueFieldTerm(0).OID).toBe(5);
    });

    it('should fall back to fieldTermForId when term has no OID', () => {
      component.condition = makeCondition({ Values: [{ FieldTerm: null, FieldID: 3 }] });
      svc.fieldTermForId.and.returnValue({ OID: 3, Code: '', Name: 'Resolved' });
      const result = component.valueFieldTerm(0);
      expect(result.Name).toBe('Resolved');
      expect(svc.fieldTermForId).toHaveBeenCalledWith(3, component.valueFieldOptions);
    });
  });

  // =========================================================================
  // dictLookupValueTerm
  // =========================================================================

  describe('dictLookupValueTerm', () => {
    it('should return the DictionaryTerm value at the given index', () => {
      component.condition = makeCondition({
        Values: [{ DictionaryTerm: { OID: 9, Code: '', Name: 'RoleTerm' } }],
      });
      const result = component.dictLookupValueTerm(0);
      expect(result.OID).toBe(9);
      expect(result.Name).toBe('RoleTerm');
    });
  });

  // =========================================================================
  // condDictLookupID — non-empty case
  // =========================================================================

  describe('condDictLookupID (with workId)', () => {
    it('should return SessionID.WorkID when condDictWorkId is set', () => {
      const workIdSignal = svc.condDictWorkId as any;
      workIdSignal.set(42);
      expect(component.condDictLookupID()).toBe('SID123.42');
    });
  });

  // =========================================================================
  // effectiveFieldId (private, via hasFieldSelected / fieldTerm)
  // =========================================================================

  describe('effectiveFieldId (private)', () => {
    it('should fall back to FieldTerm OID when FieldID and ApplicationVariable OID are 0', () => {
      component.condition = makeCondition({
        FieldID: 0,
        ApplicationVariable: null,
        FieldTerm: { OID: 15, Code: '', Name: 'FT' },
      });
      expect(component.hasFieldSelected).toBeTrue();
    });

    it('should return 0 when no id anywhere', () => {
      component.condition = makeCondition({
        FieldID: 0,
        ApplicationVariable: null,
        FieldTerm: null,
      });
      expect(component.hasFieldSelected).toBeFalse();
    });
  });

  // =========================================================================
  // selectedFieldRow / effectiveConditionFields (private, via fieldLabel)
  // =========================================================================

  describe('effectiveConditionFields (private)', () => {
    it('should append selectedFieldRow when it is not in domain', () => {
      component.condition = makeCondition({
        FieldID: 99,
        FieldTerm: { OID: 99, Code: '', Name: 'SpecialField' },
        FieldType: { OID: 0, Code: '', Name: 'TEXT' },
      });
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(1, 'Other')]);
      expect(component.fieldLabel).toBe('SpecialField');
    });
  });

  // =========================================================================
  // valueDictionary / valueDictLookupID / valueDictIsNotInEnum
  // =========================================================================

  describe('valueDictionary getter', () => {
    it('should return empty when no dictionary value', () => {
      component.condition = makeCondition({ FieldID: 0, Dictionary: null });
      expect(component.valueDictionary).toBe('');
    });

    it('should return enum key when Dictionary matches a known enum value', () => {
      component.condition = makeCondition({ FieldID: 1, Dictionary: 'RiskEventTypes_8' as Dictionary });
      svc.getConditionFieldDomain.and.returnValue([]);
      expect(component.valueDictionary).toBe('EventTypes');
    });

    it('should return NotDefinedInEnum when Dictionary does not match any enum value', () => {
      component.condition = makeCondition({ FieldID: 1, Dictionary: 'SomeCustomDict_999' as Dictionary });
      svc.getConditionFieldDomain.and.returnValue([]);
      expect(component.valueDictionary).toBe(DictionaryEnum.NotDefinedInEnum);
    });
  });

  describe('valueDictLookupID getter', () => {
    it('should return empty when dictionary is a known enum member', () => {
      component.condition = makeCondition({ FieldID: 1, Dictionary: 'RiskEventTypes_8' as Dictionary });
      svc.getConditionFieldDomain.and.returnValue([]);
      expect(component.valueDictLookupID).toBe('');
    });

    it('should return SessionID.DictionaryNo for a non-enum dictionary', () => {
      component.condition = makeCondition({ FieldID: 5, Dictionary: 'SomeCustomDict_999' as Dictionary });
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(5, 'F', 'TEXT', { DictionaryNo: 77 })]);
      expect(component.valueDictLookupID).toBe('SID123.77');
    });

    it('should return empty when non-enum dictionary but no DictionaryNo on row', () => {
      component.condition = makeCondition({ FieldID: 5, Dictionary: 'SomeCustomDict_999' as Dictionary });
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(5, 'F')]);
      expect(component.valueDictLookupID).toBe('');
    });

    it('should return SessionID.DictionaryNo via row DictionaryNumber when condition Dictionary is null', () => {
      component.condition = makeCondition({ FieldID: 5, Dictionary: null });
      svc.getConditionFieldDomain.and.returnValue([
        makeCriteria(5, 'F', 'TEXT', { DictionaryNumber: 'SomeCustomDict_999', DictionaryNo: 88 }),
      ]);
      expect(component.valueDictLookupID).toBe('SID123.88');
    });
  });

  // =========================================================================
  // decomposeElapsed (private, via ensureElapsedControls → syncValueValidators)
  // =========================================================================

  describe('decomposeElapsed (private)', () => {
    it('should return empty parts for empty UserEntered', () => {
      const result = component['decomposeElapsed'](0);
      expect(result).toEqual(['', '']);
    });

    it('should split total minutes for elapsedtime', () => {
      svc.conditionValueKind.and.returnValue('elapsedtime');
      component.condition = makeCondition({ Values: [{ UserEntered: '150' }] });
      expect(component['decomposeElapsed'](0)).toEqual(['2', '30']);
    });

    it('should return [raw, ""] for NaN in elapsedtime', () => {
      svc.conditionValueKind.and.returnValue('elapsedtime');
      component.condition = makeCondition({ Values: [{ UserEntered: 'abc' }] });
      expect(component['decomposeElapsed'](0)).toEqual(['abc', '']);
    });

    it('should split decimal total hours for elapsedcombined', () => {
      svc.conditionValueKind.and.returnValue('elapsedcombined');
      component.condition = makeCondition({ Values: [{ UserEntered: '50.5' }] });
      expect(component['decomposeElapsed'](0)).toEqual(['2', '2.5']);
    });

    it('should handle decimal with NaN left part in elapsedcombined', () => {
      svc.conditionValueKind.and.returnValue('elapsedcombined');
      component.condition = makeCondition({ Values: [{ UserEntered: 'abc.5' }] });
      expect(component['decomposeElapsed'](0)).toEqual(['0', '0.5']);
    });

    it('should split integer total hours for elapsedcombined', () => {
      svc.conditionValueKind.and.returnValue('elapsedcombined');
      component.condition = makeCondition({ Values: [{ UserEntered: '50' }] });
      expect(component['decomposeElapsed'](0)).toEqual(['2', '2']);
    });

    it('should return [raw, ""] for NaN integer in elapsedcombined', () => {
      svc.conditionValueKind.and.returnValue('elapsedcombined');
      component.condition = makeCondition({ Values: [{ UserEntered: 'xyz' }] });
      expect(component['decomposeElapsed'](0)).toEqual(['xyz', '']);
    });
  });

  // =========================================================================
  // onElapsedPartChange
  // =========================================================================

  describe('onElapsedPartChange', () => {
    function makeConditionWithElapsed(p1: any, p2: any, ue: string = ''): FormGroup {
      const cond = makeCondition({ Values: [{ UserEntered: ue }] });
      const vg = cond.get('Values.0') as FormGroup;
      vg.addControl('ElapsedPart1', new FormControl(p1));
      vg.addControl('ElapsedPart2', new FormControl(p2));
      return cond;
    }

    it('should compose hours*60+minutes for elapsedtime', () => {
      svc.conditionValueKind.and.returnValue('elapsedtime');
      component.condition = makeConditionWithElapsed('2', '30');
      component.onElapsedPartChange(0);
      expect((component.valuesArray.at(0) as FormGroup).get('UserEntered')!.value).toBe('150');
      expect(component.condition.dirty).toBeTrue();
    });

    it('should compose days*24+hours for elapsedcombined', () => {
      svc.conditionValueKind.and.returnValue('elapsedcombined');
      component.condition = makeConditionWithElapsed('2', '3');
      component.onElapsedPartChange(0);
      expect((component.valuesArray.at(0) as FormGroup).get('UserEntered')!.value).toBe('51');
    });

    it('should set combined to empty when both parts are empty', () => {
      svc.conditionValueKind.and.returnValue('elapsedtime');
      component.condition = makeConditionWithElapsed('', '');
      component.onElapsedPartChange(0);
      expect((component.valuesArray.at(0) as FormGroup).get('UserEntered')!.value).toBe('');
    });

    it('should use raw part when NaN', () => {
      svc.conditionValueKind.and.returnValue('elapsedtime');
      component.condition = makeConditionWithElapsed('abc', '');
      component.onElapsedPartChange(0);
      expect((component.valuesArray.at(0) as FormGroup).get('UserEntered')!.value).toBe('abc');
    });

    it('should return early when composed value matches current (echo guard)', () => {
      svc.conditionValueKind.and.returnValue('elapsedtime');
      component.condition = makeConditionWithElapsed('', '', '');
      const spy = spyOn<any>(component.condition, 'markAsDirty');
      component.onElapsedPartChange(0);
      expect(spy).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // syncValueValidators (private, via rebuildPickerDomains → addValue)
  // =========================================================================

  describe('syncValueValidators (private)', () => {
    it('should set time validator when valueKind is time', () => {
      svc.conditionValueKind.and.returnValue('time');
      component.condition = makeCondition({ Values: [{ UserEntered: '' }] });
      component['syncValueValidators']();
      const ue = (component.valuesArray.at(0) as FormGroup).get('UserEntered')!;
      expect(ue.validator).toBeTruthy();
    });

    it('should set integer validator when valueKind is integer', () => {
      svc.conditionValueKind.and.returnValue('integer');
      component.condition = makeCondition({ Values: [{ UserEntered: '' }] });
      component['syncValueValidators']();
      const ue = (component.valuesArray.at(0) as FormGroup).get('UserEntered')!;
      expect(ue.validator).toBeTruthy();
    });

    it('should reject invalid Cache characters for the free-text kind', () => {
      svc.conditionValueKind.and.returnValue('text');
      component.condition = makeCondition({ Values: [{ UserEntered: '' }] });
      component['syncValueValidators']();
      const ue = (component.valuesArray.at(0) as FormGroup).get('UserEntered')!;
      ue.setValue('a~b^c\\');
      expect(ue.hasError('invalidCacheCharacters')).toBeTrue();
      ue.setValue('plain text');
      expect(ue.valid).toBeTrue();
    });

    it('should clear validators for other value kinds', () => {
      svc.conditionValueKind.and.returnValue('date');
      component.condition = makeCondition({ Values: [{ UserEntered: '' }] });
      const ue = (component.valuesArray.at(0) as FormGroup).get('UserEntered')!;
      ue.setValidators([() => ({ test: true })]);
      component['syncValueValidators']();
      expect(ue.validator).toBeNull();
    });

    it('should add elapsed controls for elapsedtime kind', () => {
      svc.conditionValueKind.and.returnValue('elapsedtime');
      component.condition = makeCondition({ Values: [{ UserEntered: '150' }] });
      component['syncValueValidators']();
      const vg = component.valuesArray.at(0) as FormGroup;
      expect(vg.get('ElapsedPart1')).toBeTruthy();
      expect(vg.get('ElapsedPart2')).toBeTruthy();
    });

    it('should add elapsed controls for elapsedcombined kind', () => {
      svc.conditionValueKind.and.returnValue('elapsedcombined');
      component.condition = makeCondition({ Values: [{ UserEntered: '50' }] });
      component['syncValueValidators']();
      const vg = component.valuesArray.at(0) as FormGroup;
      expect(vg.get('ElapsedPart1')).toBeTruthy();
      expect(vg.get('ElapsedPart2')).toBeTruthy();
    });

    it('should refresh validators on existing elapsed controls', () => {
      svc.conditionValueKind.and.returnValue('elapsedtime');
      component.condition = makeCondition({ Values: [{ UserEntered: '60' }] });
      const vg = component.valuesArray.at(0) as FormGroup;
      vg.addControl('ElapsedPart1', new FormControl('1'));
      vg.addControl('ElapsedPart2', new FormControl('0'));
      component['syncValueValidators']();
      expect(vg.get('ElapsedPart1')!.validator).toBeTruthy();
    });

    it('should remove elapsed controls when kind switches away from elapsed', () => {
      svc.conditionValueKind.and.returnValue('text');
      component.condition = makeCondition({ Values: [{ UserEntered: '' }] });
      const vg = component.valuesArray.at(0) as FormGroup;
      vg.addControl('ElapsedPart1', new FormControl('1'));
      vg.addControl('ElapsedPart2', new FormControl('0'));
      component['syncValueValidators']();
      expect(vg.get('ElapsedPart1')).toBeNull();
      expect(vg.get('ElapsedPart2')).toBeNull();
    });

    it('should skip value group with no UserEntered control', () => {
      component.condition = makeCondition({ Values: [{}] });
      const vg = component.valuesArray.at(0) as FormGroup;
      vg.removeControl('UserEntered');
      expect(() => component['syncValueValidators']()).not.toThrow();
    });
  });

  // =========================================================================
  // setDateTime echo guard (private, via onDateTimeDateChange)
  // =========================================================================

  describe('setDateTime echo guard (private)', () => {
    it('should return early when combined equals current value', () => {
      component.condition = makeCondition({ Values: [{ UserEntered: '2024-01-01#14:30' }] });
      const spy = spyOn<any>(component.condition, 'markAsDirty');
      component.onDateTimeDateChange(0, '2024-01-01');
      expect(spy).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // onFieldChange — deeper branches
  // =========================================================================

  describe('onFieldChange (deeper branches)', () => {
    it('should backfill FieldTerm on echo when held term is blank', () => {
      component.condition = makeCondition({
        FieldID: 5,
        FieldTerm: { OID: 0, Code: '', Name: '' },
        ApplicationVariable: { OID: 5, Code: '', Name: 'AppVar' },
      });
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(5, 'AppVar')]);
      component.onFieldChange({ OID: 5, Code: '', Name: 'AppVar' });
      expect((component.condition.get('FieldTerm')!.value as DictTerm).Name).toBe('AppVar');
    });

    it('should blank the operator to None on a field change (must re-pick a Condition)', () => {
      // Legacy `UpdatecboConditionTypes` re-derives the Condition dropdown for the new field with the
      // operator defaulted to "None" — it is never carried over or re-mapped to the previous field's operator.
      component.condition = makeCondition({ FieldID: 0, Operator: RuleOperator.None });
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(10, 'New', 'DATE')]);
      svc.getOperatorsForResponseType.and.returnValue([{ key: RuleOperator.GreaterThan, text: 'Greater Than' }]);
      component.onFieldChange({ OID: 10, Code: '', Name: 'New' });
      expect(component.condition.get('Operator')!.value).toBe(RuleOperator.None);
    });

    it('should set FieldType on the condition from the picked row response type', () => {
      component.condition = makeCondition({ FieldID: 0, Operator: RuleOperator.None });
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(10, 'New', 'DATE')]);
      svc.getOperatorsForResponseType.and.returnValue([{ key: RuleOperator.Equal, text: 'Equal' }]);
      component.onFieldChange({ OID: 10, Code: '', Name: 'New' });
      const ft = component.condition.get('FieldType')!.value as DictTerm;
      expect(ft.Name).toBe('DATE');
    });

    it('should set Dictionary on the condition from the picked row DictionaryNumber', () => {
      component.condition = makeCondition({ FieldID: 0, Operator: RuleOperator.None });
      svc.getConditionFieldDomain.and.returnValue([
        makeCriteria(10, 'New', 'SELECT SINGLE', { DictionaryNumber: 'MyDict_42' }),
      ]);
      svc.getOperatorsForResponseType.and.returnValue([{ key: RuleOperator.Equal, text: 'Equal' }]);
      component.onFieldChange({ OID: 10, Code: '', Name: 'New' });
      expect(component.condition.get('Dictionary')!.value).toBe('MyDict_42');
    });

    it('should use echo name+id check for new condition (effectiveFieldId === 0)', () => {
      component.condition = makeCondition({
        FieldID: 0,
        FieldTerm: { OID: 0, Code: '', Name: 'SameName' },
      });
      svc.getConditionFieldDomain.and.returnValue([]);
      const spy = spyOn<any>(component.condition, 'markAsDirty');
      component.onFieldChange({ OID: 0, Code: '', Name: 'SameName' });
      expect(spy).not.toHaveBeenCalled();
    });

    it('should use displayOid from term OID when fieldId resolves to 0', () => {
      component.condition = makeCondition({ FieldID: 0, Operator: RuleOperator.None });
      svc.getConditionFieldDomain.and.returnValue([]);
      svc.getOperatorsForResponseType.and.returnValue([{ key: RuleOperator.Equal, text: 'Equal' }]);
      component.onFieldChange({ OID: 77, Code: '', Name: 'Unknown' });
      expect((component.condition.get('FieldTerm')!.value as DictTerm).OID).toBe(77);
    });
  });

  // =========================================================================
  // setConditionField (private) — AB#1770282 Database Appvar field slot
  // =========================================================================

  describe('setConditionField — Database Appvar (OID > 49999) persists on ApplicationVariable (AB#1770282)', () => {
    const DRG: DictTerm = { OID: 50012, Code: '', Name: 'ENCOUNTER:DRG' };

    it('should store a picked appvar on ApplicationVariable and leave FieldID/FieldTerm empty (legacy :22396)', () => {
      component.condition = makeCondition({ FieldID: 0, Operator: RuleOperator.None });
      svc.getConditionFieldDomain.and.returnValue([]);

      component.onFieldChange(DRG);

      expect(component.condition.get('ApplicationVariable')!.value).toEqual({ OID: 50012, Code: '', Name: 'ENCOUNTER:DRG' });
      expect(component.condition.get('FieldID')!.value).toBe(0);
      expect(component.condition.get('FieldTerm')!.value).toBeNull();
      expect(component.condition.dirty).toBeTrue();
    });

    it('should keep the picked appvar on screen via the ApplicationVariable fallback', () => {
      component.condition = makeCondition({ FieldID: 0, Operator: RuleOperator.None });
      svc.getConditionFieldDomain.and.returnValue([]);

      component.onFieldChange(DRG);

      expect(component.fieldTerm.OID).toBe(50012);
      expect(component.fieldTerm.Name).toBe('ENCOUNTER:DRG');
      expect(component.fieldLabel).toBe('ENCOUNTER:DRG');
      expect(component.hasFieldSelected).toBeTrue();
    });

    it('should store an appvar resolved from the comparison-field domain on ApplicationVariable too', () => {
      component.condition = makeCondition({ FieldID: 0, Operator: RuleOperator.None });
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(50012, 'ENCOUNTER:DRG', 'NUMERIC')]);

      component.onFieldChange(DRG);

      expect((component.condition.get('ApplicationVariable')!.value as DictTerm).OID).toBe(50012);
      expect(component.condition.get('FieldID')!.value).toBe(0);
      expect(component.condition.get('FieldTerm')!.value).toBeNull();
      expect((component.condition.get('FieldType')!.value as DictTerm).Name).toBe('NUMERIC');
    });

    it('should treat OID 49999 as a user-defined field (FieldID + FieldTerm, no ApplicationVariable)', () => {
      component.condition = makeCondition({ FieldID: 0, Operator: RuleOperator.None });
      svc.getConditionFieldDomain.and.returnValue([]);

      component.onFieldChange({ OID: 49999, Code: '', Name: 'Boundary' });

      expect(component.condition.get('FieldID')!.value).toBe(49999);
      expect((component.condition.get('FieldTerm')!.value as DictTerm).OID).toBe(49999);
      expect(component.condition.get('ApplicationVariable')!.value).toBeNull();
    });

    it('should clear ApplicationVariable when an appvar condition is switched to a user-defined field', () => {
      component.condition = makeCondition({ FieldID: 0, ApplicationVariable: DRG, Operator: RuleOperator.None, Values: [{}] });
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(10, 'MyField')]);

      component.onFieldChange({ OID: 10, Code: '', Name: 'MyField' });

      expect(component.condition.get('FieldID')!.value).toBe(10);
      expect((component.condition.get('FieldTerm')!.value as DictTerm).Name).toBe('MyField');
      expect(component.condition.get('ApplicationVariable')!.value).toBeNull();
    });

    it('should clear FieldID/FieldTerm when a user-defined field condition is switched to an appvar', () => {
      component.condition = makeCondition({
        FieldID: 10,
        FieldTerm: { OID: 10, Code: '', Name: 'MyField' },
        Operator: RuleOperator.None,
        Values: [{}],
      });
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(10, 'MyField')]);

      component.onFieldChange(DRG);

      expect(component.condition.get('FieldID')!.value).toBe(0);
      expect(component.condition.get('FieldTerm')!.value).toBeNull();
      expect((component.condition.get('ApplicationVariable')!.value as DictTerm).Name).toBe('ENCOUNTER:DRG');
    });

    it('should replace one appvar with another', () => {
      component.condition = makeCondition({ FieldID: 0, ApplicationVariable: DRG, Operator: RuleOperator.None, Values: [{}] });
      svc.getConditionFieldDomain.and.returnValue([]);

      component.onFieldChange({ OID: 50020, Code: '', Name: 'ENCOUNTER:Disposition' });

      expect(component.condition.get('ApplicationVariable')!.value).toEqual({ OID: 50020, Code: '', Name: 'ENCOUNTER:Disposition' });
      expect(component.condition.get('FieldID')!.value).toBe(0);
      expect(component.condition.get('FieldTerm')!.value).toBeNull();
    });

    it('should not rewrite a legacy-shaped appvar condition onto FieldTerm on the re-edit echo', () => {
      component.condition = makeCondition({ FieldID: 0, FieldTerm: null, ApplicationVariable: DRG });
      svc.getConditionFieldDomain.and.returnValue([]);
      const dirtySpy = spyOn<any>(component.condition, 'markAsDirty');

      component.onFieldChange(DRG);

      expect(dirtySpy).not.toHaveBeenCalled();
      expect(component.condition.get('FieldTerm')!.value).toBeNull();
      expect(component.condition.get('FieldID')!.value).toBe(0);
      expect(component.condition.get('ApplicationVariable')!.value).toEqual(DRG);
    });

    it('should backfill a blank appvar name onto ApplicationVariable (not FieldTerm) on the echo', () => {
      component.condition = makeCondition({ FieldID: 0, FieldTerm: null, ApplicationVariable: { OID: 50012, Code: '', Name: '' } });
      svc.getConditionFieldDomain.and.returnValue([]);

      component.onFieldChange(DRG);

      expect(component.condition.get('ApplicationVariable')!.value).toEqual({ OID: 50012, Code: '', Name: 'ENCOUNTER:DRG' });
      expect(component.condition.get('FieldTerm')!.value).toBeNull();
      expect(component.condition.get('FieldID')!.value).toBe(0);
    });
  });

  // =========================================================================
  // fieldIdForName (private, via fieldTerm getter)
  // =========================================================================

  describe('fieldIdForName (private)', () => {
    it('should return 0 for empty name', () => {
      expect(component['fieldIdForName']('')).toBe(0);
    });

    it('should return 0 for null name', () => {
      expect(component['fieldIdForName'](null as any)).toBe(0);
    });

    it('should return FieldID when name matches criteria case-insensitively', () => {
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(42, 'MyField')]);
      expect(component['fieldIdForName']('myfield')).toBe(42);
    });

    it('should return 0 when no match found', () => {
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(1, 'Other')]);
      expect(component['fieldIdForName']('Nonexistent')).toBe(0);
    });
  });

  // =========================================================================
  // resolveCriteriaFieldId (private, via onFieldChange)
  // =========================================================================

  describe('resolveCriteriaFieldId (private)', () => {
    it('should match by OID first', () => {
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(10, 'F')]);
      const result = component['resolveCriteriaFieldId']({ OID: 10, Code: '', Name: 'Different' });
      expect(result).toBe(10);
    });

    it('should match by name when OID does not match', () => {
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(10, 'MatchMe')]);
      const result = component['resolveCriteriaFieldId']({ OID: 999, Code: '', Name: 'MatchMe' });
      expect(result).toBe(10);
    });

    it('should fall back to server OID when neither matches', () => {
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(1, 'Other')]);
      const result = component['resolveCriteriaFieldId']({ OID: 777, Code: '', Name: 'Nope' });
      expect(result).toBe(777);
    });

    it('should handle null term gracefully', () => {
      svc.getConditionFieldDomain.and.returnValue([]);
      const result = component['resolveCriteriaFieldId'](null as any);
      expect(result).toBe(0);
    });
  });

  // =========================================================================
  // refreshCategoricalOptions — merging stored values
  // =========================================================================

  describe('refreshCategoricalOptions (private)', () => {
    it('should merge stored DictionaryTerm codes not in the option list', () => {
      svc.conditionValueKind.and.returnValue('dictionary');
      svc.getCategoricalValueOptions.and.returnValue([{ key: 'A', text: 'Alpha' }]);
      component.condition = makeCondition({
        FieldID: 1,
        Values: [{ DictionaryTerm: { OID: 0, Code: 'B', Name: 'Beta' } }],
      });
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(1, 'F')]);
      component['refreshCategoricalOptions']();
      expect(component['categoricalValueOptions'].length).toBe(2);
      expect(component['categoricalValueOptions'][1].key).toBe('B');
    });

    it('should merge a stored FieldTerm value (legacy slot) not in the option list', () => {
      svc.conditionValueKind.and.returnValue('dictionary');
      svc.getCategoricalValueOptions.and.returnValue([{ key: 'A', text: 'A' }]);
      component.condition = makeCondition({
        FieldID: 1,
        Values: [{ FieldTerm: { OID: 3, Code: '', Name: '50' }, UserEntered: '50' }],
      });
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(1, 'F')]);
      component['refreshCategoricalOptions']();
      expect(component['categoricalValueOptions']).toEqual([
        { key: 'A', text: 'A' },
        { key: '50', text: '50', id: '3' },
      ]);
    });

    it('should fall back to FieldID for the folded option id and omit it when none was held', () => {
      svc.conditionValueKind.and.returnValue('dictionary');
      svc.getCategoricalValueOptions.and.returnValue([]);
      component.condition = makeCondition({
        FieldID: 1,
        Values: [
          { FieldTerm: { OID: 0, Code: '', Name: '50' }, FieldID: 12, UserEntered: '50' },
          { DictionaryTerm: { OID: 0, Code: 'B', Name: 'B' } },
        ],
      });
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(1, 'F')]);
      component['refreshCategoricalOptions']();
      expect(component['categoricalValueOptions']).toEqual([
        { key: '50', text: '50', id: '12' },
        { key: 'B', text: 'B' },
      ]);
    });

    it('should write the held option id when a folded value is re-picked on another In List row', () => {
      svc.conditionValueKind.and.returnValue('dictionary');
      svc.getCategoricalValueOptions.and.returnValue([]);
      component.condition = makeCondition({
        FieldID: 1,
        Values: [{ FieldTerm: { OID: 3, Code: '', Name: '50' }, FieldID: 3, UserEntered: '50' }, {}],
      });
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(1, 'F')]);
      component['refreshCategoricalOptions']();
      component.onDictLocalValueChange(1, { OID: 1, Code: '50', Name: '50' });
      const group = component.valuesArray.at(1) as FormGroup;
      expect(group.get('FieldTerm')!.value).toEqual({ OID: 3, Code: '', Name: '50' });
      expect(group.get('FieldID')!.value).toBe(3);
    });

    it('should not fold a non-dictionary row value into the coded domain', () => {
      svc.conditionValueKind.and.returnValue('text');
      svc.getCategoricalValueOptions.and.returnValue([]);
      component.condition = makeCondition({ FieldID: 1, Values: [{ UserEntered: 'free text' }] });
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(1, 'F')]);
      component['refreshCategoricalOptions']();
      expect(component['categoricalValueOptions']).toEqual([]);
    });

    it('should not duplicate codes already in the option list', () => {
      svc.conditionValueKind.and.returnValue('dictionary');
      svc.getCategoricalValueOptions.and.returnValue([{ key: 'A', text: 'Alpha' }]);
      component.condition = makeCondition({
        FieldID: 1,
        Values: [{ DictionaryTerm: { OID: 0, Code: 'A', Name: 'Alpha' } }],
      });
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(1, 'F')]);
      component['refreshCategoricalOptions']();
      expect(component['categoricalValueOptions'].length).toBe(1);
    });
  });

  // =========================================================================
  // dictLocalValueTerm — code not found in options (OID=0 fallback)
  // =========================================================================

  describe('dictLocalValueTerm (code not in options)', () => {
    it('should return OID=0 when code does not match any option', () => {
      component['categoricalValueOptions'] = [{ key: 'A', text: 'Alpha' }];
      component.condition = makeCondition({
        Values: [{ DictionaryTerm: { OID: 0, Code: 'Z', Name: '' } }],
      });
      const term = component.dictLocalValueTerm(0);
      expect(term.OID).toBe(0);
      expect(term.Code).toBe('Z');
    });
  });

  // =========================================================================
  // valueFieldName — fallback to fieldLabel
  // =========================================================================

  describe('valueFieldName (fallback to fieldLabel)', () => {
    it('should fall back to fieldLabel when FieldTerm and AppVar names are empty', () => {
      svc.fieldTermForId.and.returnValue({ OID: 3, Code: '', Name: 'Resolved' });
      component.condition = makeCondition({ FieldID: 3, FieldTerm: null, ApplicationVariable: null });
      expect(component.valueFieldName).toBe('Resolved');
    });

    it('should return empty when nothing resolves', () => {
      svc.fieldTermForId.and.returnValue({ OID: 0, Code: '', Name: '' });
      component.condition = makeCondition({ FieldID: 0, FieldTerm: null, ApplicationVariable: null });
      expect(component.valueFieldName).toBe('');
    });
  });

  // =========================================================================
  // valuesMissing — empty rows array
  // =========================================================================

  describe('valuesMissing (empty rows)', () => {
    it('should return false when rows array is empty', () => {
      svc.operatorNeedsNoValue.and.returnValue(false);
      component.condition = makeCondition();
      component.valuesArray.clear();
      expect(component.valuesMissing).toBeFalse();
    });
  });

  // =========================================================================
  // valueMissing — DictionaryTerm.Name branch
  // =========================================================================

  describe('valueMissing (DictionaryTerm Name)', () => {
    it('should return false when DictionaryTerm has Name only', () => {
      component.condition = makeCondition({
        Values: [{ DictionaryTerm: { OID: 0, Code: '', Name: 'HasName' } }],
      });
      expect(component.valueMissing(0)).toBeFalse();
    });
  });

  // =========================================================================
  // valuePills — ApplicationVariable.Name fallback
  // =========================================================================

  describe('valuePills (ApplicationVariable.Name)', () => {
    it('should use ApplicationVariable.Name when other names are empty', () => {
      component.condition = makeCondition({
        IsValue: true,
        Values: [{
          FieldTerm: null,
          DictionaryTerm: null,
          ApplicationVariable: { OID: 1, Code: '', Name: 'AppVarName' },
          UserEntered: '',
        }],
      });
      expect(component.valuePills[0].text).toBe('AppVarName');
    });
  });

  // =========================================================================
  // TARGETED BRANCH COVERAGE — null/undefined fallback paths
  // =========================================================================

  describe('null-fallback branches', () => {
    // onFieldChange: term?.Name ?? '' (line 607)
    it('onFieldChange should handle term with undefined Name', () => {
      component.condition = makeCondition({ FieldID: 0, Operator: RuleOperator.None });
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(10, 'F')]);
      svc.getOperatorsForResponseType.and.returnValue([{ key: RuleOperator.Equal, text: 'Equal' }]);
      component.onFieldChange({ OID: 10, Code: '', Name: undefined as any });
      expect((component.condition.get('FieldTerm')!.value as DictTerm).Name).toBe('');
    });

    // onFieldChange: pickedRow with no ResponseValidation (line 622 ?? '' fallback)
    it('onFieldChange should handle pickedRow with no ResponseValidation', () => {
      component.condition = makeCondition({ FieldID: 0, Operator: RuleOperator.None });
      const criteria = makeCriteria(10, 'F');
      (criteria as any).ResponseValidation = null;
      svc.getConditionFieldDomain.and.returnValue([criteria]);
      svc.getOperatorsForResponseType.and.returnValue([{ key: RuleOperator.Equal, text: 'Equal' }]);
      component.onFieldChange({ OID: 10, Code: '', Name: 'F' });
      expect(component.condition.get('FieldType')!.value).toBeNull();
    });

    // onValueFieldChange: term?.Name ?? '' (line 655)
    it('onValueFieldChange should handle term with undefined Name', () => {
      component.condition = makeCondition({ Values: [{ FieldID: 0 }] });
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(7, 'VF')]);
      component.onValueFieldChange(0, { OID: 7, Code: '', Name: undefined as any });
      const ft = (component.valuesArray.at(0) as FormGroup).get('FieldTerm')!.value as DictTerm;
      expect(ft.Name).toBe('');
    });

    // onDictLocalValueChange: term with no Code (line 707 falsy branch)
    it('onDictLocalValueChange should treat term with null Code as empty string code', () => {
      component.condition = makeCondition({
        Values: [{ DictionaryTerm: { OID: 0, Code: '', Name: '' } }],
      });
      const spy = spyOn<any>(component.condition, 'markAsDirty');
      component.onDictLocalValueChange(0, { OID: 1, Code: null as any, Name: 'X' });
      // null Code → '' matches held '' → echo guard fires
      expect(spy).not.toHaveBeenCalled();
    });

    // onDictLocalValueChange: the persisted value is the coded key, not the picked term's Name
    it('onDictLocalValueChange should persist the code even when term Name is undefined', () => {
      component.condition = makeCondition({
        Values: [{ DictionaryTerm: null }],
      });
      component.onDictLocalValueChange(0, { OID: 1, Code: 'NEW', Name: undefined as any });
      const ft = (component.valuesArray.at(0) as FormGroup).get('FieldTerm')!.value as DictTerm;
      expect(ft.Name).toBe('NEW');
    });

    // onDictLookupValueChange: term with no OID (line 734 || 0)
    it('onDictLookupValueChange should handle term with undefined OID', () => {
      component.condition = makeCondition({ Values: [{ DictionaryTerm: null }] });
      component.onDictLookupValueChange(0, { OID: undefined as any, Code: '', Name: 'NewRole' });
      const dt = (component.valuesArray.at(0) as FormGroup).get('DictionaryTerm')!.value as DictTerm;
      expect(dt.OID).toBe(0);
      expect(dt.Name).toBe('NewRole');
    });

    // onDictLookupValueChange: term?.Name ?? '' and held?.Name ?? '' (line 738)
    it('onDictLookupValueChange should treat undefined Name as empty for echo check', () => {
      component.condition = makeCondition({
        Values: [{ DictionaryTerm: { OID: 5, Code: '', Name: undefined as any } }],
      });
      const spy = spyOn<any>(component.condition, 'markAsDirty');
      component.onDictLookupValueChange(0, { OID: 5, Code: '', Name: undefined as any });
      expect(spy).not.toHaveBeenCalled();
    });

    // onDictLookupValueChange: term?.Name ?? '' on setValue (line 741)
    it('onDictLookupValueChange should write empty Name when term Name is undefined', () => {
      component.condition = makeCondition({ Values: [{ DictionaryTerm: null }] });
      component.onDictLookupValueChange(0, { OID: 8, Code: '', Name: undefined as any });
      const dt = (component.valuesArray.at(0) as FormGroup).get('DictionaryTerm')!.value as DictTerm;
      expect(dt.Name).toBe('');
    });

    // setDateTime: date ?? '' and time ?? '' (lines 795-796)
    it('onDateTimeDateChange should handle null date param', () => {
      component.condition = makeCondition({ Values: [{ UserEntered: 'old#time' }] });
      component.onDateTimeDateChange(0, null as any);
      expect((component.valuesArray.at(0) as FormGroup).get('UserEntered')!.value).toBe('#time');
    });

    it('onDateTimeTimeChange should handle null time param', () => {
      component.condition = makeCondition({ Values: [{ UserEntered: 'date#old' }] });
      component.onDateTimeTimeChange(0, null as any);
      expect((component.valuesArray.at(0) as FormGroup).get('UserEntered')!.value).toBe('date#');
    });

    // fieldTerm: resolvedId || term.OID fallback (line 327)
    it('fieldTerm should use term.OID when resolvedId is 0', () => {
      component.condition = makeCondition({
        FieldID: 0,
        FieldTerm: { OID: 55, Code: '', Name: 'MyField' },
        ApplicationVariable: null,
      });
      svc.getConditionFieldDomain.and.returnValue([]);
      const result = component.fieldTerm;
      expect(result.OID).toBe(55);
      expect(result.Name).toBe('MyField');
    });

    // dictLocalValueTerm: the held code is shown as-is when it has no matching option
    it('dictLocalValueTerm should show the held code when it is not in options', () => {
      component['categoricalValueOptions'] = [{ key: 'X', text: 'XVal' }];
      component.condition = makeCondition({
        Values: [{ DictionaryTerm: { OID: 0, Code: 'Z', Name: null as any } }],
      });
      const term = component.dictLocalValueTerm(0);
      expect(term.Name).toBe('Z');
    });

    it('dictLocalValueTerm should display the matched option text over a stale held Name', () => {
      // A RADIO GROUP rule saved while options displayed the label: held Name = label, option text = value.
      component['categoricalValueOptions'] = [{ key: 'Y', text: 'Y' }];
      component.condition = makeCondition({
        Values: [{ DictionaryTerm: { OID: 0, Code: 'Y', Name: 'Yes' } }],
      });
      expect(component.dictLocalValueTerm(0).Name).toBe('Y');
    });

    // valueDictIsNotInEnum: Dictionary.NotDefinedInEnum branch (line 506-507)
    it('valueDictLookupID should treat NotDefinedInEnum Dictionary as not-in-enum', () => {
      component.condition = makeCondition({ FieldID: 5, Dictionary: 'NotDefinedInEnum' as Dictionary });
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(5, 'F', 'TEXT', { DictionaryNo: 33 })]);
      expect(component.valueDictLookupID).toBe('SID123.33');
    });

    // condExtraLocalTerms: Number(c.FieldID) || 0 fallback (line 203)
    it('rebuildPickerDomains should use 0 OID when criteria FieldID is non-numeric', () => {
      svc.getConditionFieldDomain.and.returnValue([
        makeCriteria('abc' as any, 'NonNumericField'),
      ]);
      component['rebuildPickerDomains']();
      expect(component.condExtraLocalTerms[0].OID).toBe(0);
    });

    // toFieldOptions: (fields ?? []) fallback (line 303)
    it('toFieldOptions should handle null input', () => {
      const result = component['toFieldOptions'](null as any);
      expect(result).toEqual([]);
    });

    // fieldIdForName: criteria with null Criteria (line 340 ?? '' fallback)
    it('fieldIdForName should handle criteria with null Criteria field', () => {
      svc.getConditionFieldDomain.and.returnValue([
        { FieldID: 1, Criteria: null, ResponseValidation: null, SystemField: false } as any,
      ]);
      expect(component['fieldIdForName']('anything')).toBe(0);
    });

    // resolveCriteriaFieldId: name match with null Criteria (line 669 ?? '' fallback)
    it('resolveCriteriaFieldId should handle criteria with null Criteria in name match', () => {
      svc.getConditionFieldDomain.and.returnValue([
        { FieldID: 1, Criteria: null, ResponseValidation: null, SystemField: false } as any,
      ]);
      const result = component['resolveCriteriaFieldId']({ OID: 999, Code: '', Name: 'Nope' });
      expect(result).toBe(999);
    });

    // onElapsedPartChange: p1 empty, p2 = 'abc' → NaN → combined = p1 || p2 = 'abc' (line 882)
    it('onElapsedPartChange should use p2 when p1 is empty and NaN', () => {
      svc.conditionValueKind.and.returnValue('elapsedtime');
      const cond = makeCondition({ Values: [{ UserEntered: '' }] });
      const vg = cond.get('Values.0') as FormGroup;
      vg.addControl('ElapsedPart1', new FormControl(''));
      vg.addControl('ElapsedPart2', new FormControl('abc'));
      component.condition = cond;
      component.onElapsedPartChange(0);
      expect(vg.get('UserEntered')!.value).toBe('abc');
    });

    // onElapsedPartChange: p1 || 0 fallback (line 878)
    it('onElapsedPartChange should use 0 for empty p1 with valid p2', () => {
      svc.conditionValueKind.and.returnValue('elapsedtime');
      const cond = makeCondition({ Values: [{ UserEntered: '' }] });
      const vg = cond.get('Values.0') as FormGroup;
      vg.addControl('ElapsedPart1', new FormControl(''));
      vg.addControl('ElapsedPart2', new FormControl('30'));
      component.condition = cond;
      component.onElapsedPartChange(0);
      expect(vg.get('UserEntered')!.value).toBe('30');
    });

    // refreshOperators: field with no Criteria falls back to FieldTerm Name (line 982-984)
    it('refreshOperators should fall back to FieldTerm Name when field Criteria is empty', () => {
      component.condition = makeCondition({
        FieldID: 5,
        FieldTerm: { OID: 5, Code: '', Name: 'FallbackName' },
      });
      svc.getConditionFieldDomain.and.returnValue([
        { FieldID: 5, Criteria: '', ResponseValidation: { OID: 0, Code: '', Name: 'TEXT' }, SystemField: false } as any,
      ]);
      svc.resolveResponseType.and.returnValue('TEXT');
      component['refreshOperators']();
      expect(svc.resolveResponseType).toHaveBeenCalledWith('TEXT', 'FallbackName');
    });

    // refreshOperators: field with no ResponseValidation (line 985 ?? '' fallback)
    it('refreshOperators should handle field with null ResponseValidation', () => {
      component.condition = makeCondition({ FieldID: 5 });
      svc.getConditionFieldDomain.and.returnValue([
        { FieldID: 5, Criteria: 'F', ResponseValidation: null, SystemField: false } as any,
      ]);
      svc.resolveResponseType.and.returnValue('');
      component['refreshOperators']();
      expect(svc.resolveResponseType).toHaveBeenCalledWith('', 'F');
    });

    // refreshCategoricalOptions: getCategoricalValueOptions returns null (line 994 ?? [])
    it('refreshCategoricalOptions should handle null return from service', () => {
      svc.getCategoricalValueOptions.and.returnValue(null as any);
      svc.getConditionFieldDomain.and.returnValue([]);
      component.condition = makeCondition({ FieldID: 0, Values: [{}] });
      component['refreshCategoricalOptions']();
      expect(component['categoricalValueOptions']).toEqual([]);
    });

    // refreshCategoricalOptions: merged term with null Name → key fallback (line 1003)
    it('refreshCategoricalOptions should use key as text when term Name is null', () => {
      svc.conditionValueKind.and.returnValue('dictionary');
      svc.getCategoricalValueOptions.and.returnValue([]);
      svc.getConditionFieldDomain.and.returnValue([]);
      component.condition = makeCondition({
        FieldID: 0,
        Values: [{ DictionaryTerm: { OID: 0, Code: 'XYZ', Name: null as any } }],
      });
      component['refreshCategoricalOptions']();
      expect(component['categoricalValueOptions'][0].text).toBe('XYZ');
    });

    // onFieldChange: new condition echo check — different name should NOT echo (line 595)
    it('onFieldChange should not echo for new condition when names differ', () => {
      component.condition = makeCondition({
        FieldID: 0,
        Operator: RuleOperator.None,
        FieldTerm: { OID: 0, Code: '', Name: 'OldName' },
      });
      svc.getConditionFieldDomain.and.returnValue([]);
      svc.getOperatorsForResponseType.and.returnValue([{ key: RuleOperator.Equal, text: 'Equal' }]);
      component.onFieldChange({ OID: 0, Code: '', Name: 'NewName' });
      expect(component.condition.dirty).toBeTrue();
    });

    // syncValueValidators: valuesArray?.controls ?? [] fallback (line 235)
    it('syncValueValidators should handle null valuesArray', () => {
      component.condition = new FormGroup({}) as any;
      expect(() => component['syncValueValidators']()).not.toThrow();
    });

    // valuesMissing: valuesArray?.controls ?? [] (line 427)
    it('valuesMissing should return false when condition has no Values', () => {
      svc.operatorNeedsNoValue.and.returnValue(false);
      component.condition = new FormGroup({}) as any;
      expect(component.valuesMissing).toBeFalse();
    });

    // valuePills: valuesArray?.controls ?? [] (line 961)
    it('valuePills should return empty when condition has no Values', () => {
      component.condition = new FormGroup({ IsValue: new FormControl(true) }) as any;
      expect(component.valuePills).toEqual([]);
    });

    // refreshCategoricalOptions: valuesArray?.controls ?? [] (line 999)
    it('refreshCategoricalOptions should handle condition with no Values', () => {
      svc.getCategoricalValueOptions.and.returnValue([{ key: 'A', text: 'A' }]);
      svc.getConditionFieldDomain.and.returnValue([]);
      component.condition = new FormGroup({
        FieldID: new FormControl(0),
        FieldTerm: new FormControl(null),
        FieldType: new FormControl(null),
        ApplicationVariable: new FormControl(null),
      }) as any;
      component['refreshCategoricalOptions']();
      expect(component['categoricalValueOptions'].length).toBe(1);
    });

    // fieldTerm: resolvedId || term.OID — need resolvedId=0 so term.OID fallback fires (line 327)
    it('fieldTerm should use term.OID when both effectiveFieldId and fieldIdForName return 0', () => {
      // FieldID=0, ApplicationVariable=null, FieldTerm.OID=0 → effectiveFieldId=0
      // domain=[] → fieldIdForName returns 0 → resolvedId=0 → 0 || term.OID = 77
      component.condition = makeCondition({
        FieldID: 0,
        FieldTerm: { OID: 77, Code: '', Name: 'Unresolved' },
        ApplicationVariable: null,
      });
      // Return domain that does NOT match 'Unresolved' so fieldIdForName returns 0,
      // but ALSO does not match OID 77 so effectiveConditionFields appends selectedFieldRow.
      // However, selectedFieldRow uses effectiveFieldId for FieldID — that's 0||0||77 = 77.
      // So effectiveFieldId returns 77 from FieldTerm.OID fallback, making resolvedId=77.
      // To truly get resolvedId=0: we need effectiveFieldId=0 AND fieldIdForName=0.
      // effectiveFieldId=0 requires FieldID=0, AppVar.OID=0, FieldTerm.OID=0.
      component.condition = makeCondition({
        FieldID: 0,
        FieldTerm: { OID: 0, Code: '', Name: 'Unresolved' },
        ApplicationVariable: null,
      });
      svc.getConditionFieldDomain.and.returnValue([]);
      const result = component.fieldTerm;
      // resolvedId = 0 || fieldIdForName('Unresolved') = 0 → 0 || term.OID(0) = 0
      expect(result.OID).toBe(0);
      expect(result.Name).toBe('Unresolved');
    });

    // onFieldChange echo: heldFieldId=0, term.Name null → (null ?? '') === storedName (line 595)
    it('onFieldChange should hit name-match echo for new condition with null term Name', () => {
      component.condition = makeCondition({
        FieldID: 0,
        FieldTerm: { OID: 0, Code: '', Name: '' },
      });
      svc.getConditionFieldDomain.and.returnValue([]);
      const spy = spyOn<any>(component.condition, 'markAsDirty');
      component.onFieldChange({ OID: 0, Code: '', Name: null as any });
      // heldFieldId=0 → echoesHeldField = (0===0) && ((null ?? '') === '') → true → echo
      expect(spy).not.toHaveBeenCalled();
    });

    // onSelectValueChange: no UserEntered control → ?? '' fallback (line 754)
    it('onSelectValueChange should use empty fallback when UserEntered control is absent', () => {
      component.condition = makeCondition({ Values: [{}] });
      (component.valuesArray.at(0) as FormGroup).removeControl('UserEntered');
      const spy = spyOn<any>(component.condition, 'markAsDirty');
      // key '' → echo guard: '' || '' === (undefined ?? '') → true
      component.onSelectValueChange(0, '');
      expect(spy).not.toHaveBeenCalled();
    });

    // selectValueKey: no UserEntered control → ?? '' fallback (line 764)
    it('selectValueKey should return empty when value group has no UserEntered control', () => {
      component.condition = makeCondition({ Values: [{}] });
      (component.valuesArray.at(0) as FormGroup).removeControl('UserEntered');
      expect(component.selectValueKey(0)).toBe('');
    });

    // dateTimeParts: no UserEntered control → ?? '' fallback (line 772)
    it('dateTimeDatePart should return empty when UserEntered control is absent', () => {
      component.condition = makeCondition({ Values: [{}] });
      (component.valuesArray.at(0) as FormGroup).removeControl('UserEntered');
      expect(component.dateTimeDatePart(0)).toBe('');
      expect(component.dateTimeTimePart(0)).toBe('');
    });

    // setDateTime echo guard: no UserEntered control → ?? '' (line 800)
    it('onDateTimeDateChange should use empty fallback when UserEntered control is absent', () => {
      component.condition = makeCondition({ Values: [{}] });
      (component.valuesArray.at(0) as FormGroup).removeControl('UserEntered');
      const spy = spyOn<any>(component.condition, 'markAsDirty');
      // combined = '' matches undefined ?? '' = '' → echo
      component.onDateTimeDateChange(0, '');
      expect(spy).not.toHaveBeenCalled();
    });

    // decomposeElapsed: no UserEntered control → ?? '' fallback (line 835)
    it('decomposeElapsed should return empty parts when UserEntered control is absent', () => {
      component.condition = makeCondition({ Values: [{}] });
      (component.valuesArray.at(0) as FormGroup).removeControl('UserEntered');
      expect(component['decomposeElapsed'](0)).toEqual(['', '']);
    });

    // onElapsedPartChange: no UserEntered control → ?? '' in echo guard (line 889)
    it('onElapsedPartChange should use empty fallback when UserEntered control is absent', () => {
      svc.conditionValueKind.and.returnValue('elapsedtime');
      const cond = makeCondition({ Values: [{}] });
      const vg = cond.get('Values.0') as FormGroup;
      vg.removeControl('UserEntered');
      vg.addControl('ElapsedPart1', new FormControl(''));
      vg.addControl('ElapsedPart2', new FormControl(''));
      component.condition = cond;
      const spy = spyOn<any>(component.condition, 'markAsDirty');
      component.onElapsedPartChange(0);
      // combined = '' matches undefined ?? '' = '' → echo
      expect(spy).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // EFFECT — constructor effect callback
  // =========================================================================

  describe('constructor effect', () => {
    it('should call rebuildPickerDomains and markForCheck when condComparisonFields changes', async () => {
      // Rebuild TestBed with an empty template so detectChanges doesn't instantiate
      // child components (cm-dictionary → DictionaryService → CoreService).
      await TestBed.resetTestingModule()
        .configureTestingModule({
          imports: [ReactiveFormsModule],
          providers: [
            { provide: RulesTabService, useValue: svc },
            { provide: AuthenticationService, useValue: authSvc },
            { provide: FieldTabService, useValue: fieldTabSvc },
            { provide: FormDefinitionService, useValue: formDefSvc },
            { provide: BsModalService, useValue: modalSvc },
          ],
          schemas: [NO_ERRORS_SCHEMA],
        })
        .overrideComponent(LogicBlockComponent, {
          set: {
            template: '<div></div>',
            imports: [ReactiveFormsModule],
            providers: [
              {
                provide: CMValidators,
                useValue: {
                  validateTime: () => () => null,
                  integer: () => () => null,
                  validNumber: () => () => null,
                },
              },
            ],
          },
        })
        .compileComponents();

      const fx = TestBed.createComponent(LogicBlockComponent);
      const comp = fx.componentInstance;
      comp.condition = makeCondition();

      const rebuildSpy = spyOn<any>(comp, 'rebuildPickerDomains').and.stub();
      const markSpy = spyOn(comp['cdRef'], 'markForCheck');

      (svc.condComparisonFields as any).set([makeCriteria(99, 'NewDBField')]);
      fx.detectChanges();

      expect(rebuildSpy).toHaveBeenCalled();
      expect(markSpy).toHaveBeenCalled();
      fx.destroy();
    });
  });

  // =========================================================================
  // ADDITIONAL BRANCH COVERAGE — uncovered paths
  // =========================================================================

  describe('valuePills (DictionaryTerm.Name path)', () => {
    it('should use DictionaryTerm.Name when FieldTerm.Name is empty', () => {
      component.condition = makeCondition({
        IsValue: true,
        Values: [{
          FieldTerm: null,
          DictionaryTerm: { OID: 5, Code: 'C', Name: 'DictName' },
          UserEntered: 'UE',
        }],
      });
      expect(component.valuePills[0].text).toBe('DictName');
    });
  });

  describe('ensureElapsedControls (elapsedcombined refresh)', () => {
    it('should refresh Part2 with validNumber validator for elapsedcombined', () => {
      svc.conditionValueKind.and.returnValue('elapsedcombined');
      component.condition = makeCondition({ Values: [{ UserEntered: '50' }] });
      const vg = component.valuesArray.at(0) as FormGroup;
      vg.addControl('ElapsedPart1', new FormControl('2'));
      vg.addControl('ElapsedPart2', new FormControl('2'));
      component['syncValueValidators']();
      expect(vg.get('ElapsedPart1')!.validator).toBeTruthy();
      expect(vg.get('ElapsedPart2')!.validator).toBeTruthy();
    });
  });

  describe('removeElapsedControls (no-op path)', () => {
    it('should not throw when elapsed controls do not exist', () => {
      svc.conditionValueKind.and.returnValue('text');
      component.condition = makeCondition({ Values: [{ UserEntered: '' }] });
      const vg = component.valuesArray.at(0) as FormGroup;
      expect(vg.get('ElapsedPart1')).toBeNull();
      expect(() => component['syncValueValidators']()).not.toThrow();
    });
  });

  describe('onOperatorChange (takesList=true preserves values)', () => {
    it('should NOT collapse values when new operator takes a list', () => {
      component.condition = makeCondition({ Operator: RuleOperator.Equal, Values: [{}, {}, {}] });
      svc.operatorTakesList.and.returnValue(true);
      component.onOperatorChange(RuleOperator.InList);
      expect(component.valuesArray.length).toBe(3);
    });
  });

  describe('removeValue (dirty flag)', () => {
    it('should mark condition dirty when removing a value', () => {
      component.condition = makeCondition({ Values: [{}, {}] });
      component.removeValue(0);
      expect(component.condition.dirty).toBeTrue();
    });

    it('should NOT mark condition dirty when only one value remains', () => {
      component.condition = makeCondition({ Values: [{}] });
      const spy = spyOn<any>(component.condition, 'markAsDirty');
      component.removeValue(0);
      expect(spy).not.toHaveBeenCalled();
    });
  });

  describe('condExtraLocalTerms filter', () => {
    it('should exclude rows with falsy FieldID', () => {
      svc.getConditionFieldDomain.and.returnValue([
        makeCriteria(0, 'ZeroId'),
        makeCriteria(5, 'ValidField'),
      ]);
      component['rebuildPickerDomains']();
      expect(component.condExtraLocalTerms.length).toBe(1);
      expect(component.condExtraLocalTerms[0].Name).toBe('ValidField');
    });

    it('should exclude rows with empty Criteria', () => {
      svc.getConditionFieldDomain.and.returnValue([
        makeCriteria(1, ''),
        makeCriteria(5, 'ValidField'),
      ]);
      component['rebuildPickerDomains']();
      expect(component.condExtraLocalTerms.length).toBe(1);
      expect(component.condExtraLocalTerms[0].Name).toBe('ValidField');
    });
  });

  describe('onDictLookupValueChange (same OID, different Name)', () => {
    it('should update when OID matches but Name differs', () => {
      component.condition = makeCondition({
        Values: [{ DictionaryTerm: { OID: 5, Code: '', Name: 'OldName' } }],
      });
      component.onDictLookupValueChange(0, { OID: 5, Code: '', Name: 'NewName' });
      const dt = (component.valuesArray.at(0) as FormGroup).get('DictionaryTerm')!.value as DictTerm;
      expect(dt.Name).toBe('NewName');
      expect(component.condition.dirty).toBeTrue();
    });
  });

  describe('fieldTerm (backfill via fieldIdForName)', () => {
    it('should backfill OID from fieldIdForName when effectiveFieldId is 0 and name matches criteria', () => {
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(42, 'MyField')]);
      component.condition = makeCondition({
        FieldID: 0,
        FieldTerm: { OID: 0, Code: '', Name: 'MyField' },
        ApplicationVariable: null,
      });
      const result = component.fieldTerm;
      expect(result.OID).toBe(42);
      expect(result.Name).toBe('MyField');
    });
  });

  describe('selectedFieldRow (condition null safety)', () => {
    it('should not throw when condition is null', () => {
      component.condition = null as any;
      svc.getConditionFieldDomain.and.returnValue([]);
      expect(() => component.fieldLabel).not.toThrow();
    });
  });

  describe('valueDictionaryValue (no matching row)', () => {
    it('should return empty when condition Dictionary is null and no matching field row exists', () => {
      component.condition = makeCondition({ FieldID: 999, Dictionary: null });
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(1, 'Other')]);
      expect(component.valueDictionary).toBe('');
    });
  });

  describe('onFieldChange (pickedRow with DictionaryNumber=null)', () => {
    it('should set Dictionary to null when picked row has no DictionaryNumber', () => {
      component.condition = makeCondition({ FieldID: 0, Operator: RuleOperator.None });
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(10, 'New', 'TEXT')]);
      svc.getOperatorsForResponseType.and.returnValue([{ key: RuleOperator.Equal, text: 'Equal' }]);
      component.onFieldChange({ OID: 10, Code: '', Name: 'New' });
      expect(component.condition.get('Dictionary')!.value).toBeNull();
    });
  });

  describe('onFieldChange echo (hydrated condition, id match only)', () => {
    it('should echo when heldFieldId > 0 and fieldId matches even if names differ', () => {
      component.condition = makeCondition({
        FieldID: 5,
        FieldTerm: { OID: 5, Code: '', Name: 'OldName' },
      });
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(5, 'OldName')]);
      const spy = spyOn<any>(component.condition, 'markAsDirty');
      component.onFieldChange({ OID: 5, Code: '', Name: 'DifferentDisplayName' });
      expect(spy).not.toHaveBeenCalled();
    });
  });

  describe('onElapsedPartChange (elapsedcombined composition)', () => {
    it('should compose days*24+hours with empty p2', () => {
      svc.conditionValueKind.and.returnValue('elapsedcombined');
      const cond = makeCondition({ Values: [{ UserEntered: '' }] });
      const vg = cond.get('Values.0') as FormGroup;
      vg.addControl('ElapsedPart1', new FormControl('3'));
      vg.addControl('ElapsedPart2', new FormControl(''));
      component.condition = cond;
      component.onElapsedPartChange(0);
      expect(vg.get('UserEntered')!.value).toBe('72');
    });
  });

  describe('valueDictLookupID (Dictionary=NotDefinedInEnum, no condition Dictionary)', () => {
    it('should return empty when valueDictionaryValue is empty (no condition dict, no row)', () => {
      component.condition = makeCondition({ FieldID: 999, Dictionary: null });
      svc.getConditionFieldDomain.and.returnValue([]);
      expect(component.valueDictLookupID).toBe('');
    });
  });

  describe('valueKind (dictlookup override for all non-none/field kinds)', () => {
    it('should return dictlookup for text kind when isUserRoleField', () => {
      svc.conditionValueKind.and.returnValue('text');
      svc.isUserRoleConditionField.and.returnValue(true);
      expect(component.valueKind).toBe('dictlookup');
    });

    it('should return dictlookup for select kind when isUserRoleField', () => {
      svc.conditionValueKind.and.returnValue('select');
      svc.isUserRoleConditionField.and.returnValue(true);
      expect(component.valueKind).toBe('dictlookup');
    });
  });

  describe('decomposeElapsed (elapsedcombined integer without decimal)', () => {
    it('should split integer total hours with zero remainder', () => {
      svc.conditionValueKind.and.returnValue('elapsedcombined');
      component.condition = makeCondition({ Values: [{ UserEntered: '48' }] });
      expect(component['decomposeElapsed'](0)).toEqual(['2', '0']);
    });
  });

  describe('onOperatorChange (no-value operator resets then syncs validators)', () => {
    it('should call syncValueValidators even after resetValues for a no-value operator', () => {
      svc.operatorNeedsNoValue.and.callFake((op: string) => op === RuleOperator.HasAnyValue);
      svc.operatorTakesList.and.returnValue(false);
      component.condition = makeCondition({ Values: [{ UserEntered: 'old' }] });
      component.onOperatorChange(RuleOperator.HasAnyValue);
      expect(component.valuesArray.length).toBe(1);
      expect((component.valuesArray.at(0) as FormGroup).get('UserEntered')!.value).toBe('');
    });
  });

  describe('condExtraLocalTerms (null Criteria row)', () => {
    it('should exclude rows with null Criteria', () => {
      svc.getConditionFieldDomain.and.returnValue([
        { FieldID: 5, Criteria: null, ResponseValidation: null, SystemField: false } as any,
      ]);
      component['rebuildPickerDomains']();
      expect(component.condExtraLocalTerms.length).toBe(0);
    });
  });

  // =========================================================================
  // onFieldChange — async UserFormDefnConditionNewGet fetch
  // =========================================================================

  describe('onFieldChange — ConditionNewGet async fetch', () => {
    beforeEach(() => {
      const payerCriteria = makeCriteria(10, 'Payer', 'SELECT SINGLE', { DictionaryNumber: 'Payer_31' });
      component.criteria = [payerCriteria];
      // Unconfigured (Operator None, no values) so the field change applies without the confirm gate —
      // the confirm/cancel flow is covered by the dedicated onFieldChange tests above.
      component.condition = makeCondition({ FieldID: 0, Operator: RuleOperator.None });
      svc.getConditionFieldDomain.and.returnValue([payerCriteria]);
      svc.resolveResponseType.and.returnValue('SELECT SINGLE');
      (svc.condDictWorkId as any).set(99);
    });

    it('should call getUserFormDefnConditionNew when fieldId and workId are positive', () => {
      formDefSvc.getUserFormDefnConditionNew.and.returnValue(EMPTY);
      component.onFieldChange({ OID: 10, Code: '', Name: 'Payer' });
      expect(component.condition.get('FieldID')?.value).toBe(10);
      expect(formDefSvc.getUserFormDefnConditionNew).toHaveBeenCalledWith(10, 99);
    });

    it('should update FieldType when server returns a different response type', () => {
      // Local says TEXT, server overrides to SELECT SINGLE
      const textCriteria = makeCriteria(10, 'Payer', 'TEXT', { DictionaryNumber: 'Payer_31' });
      component.criteria = [textCriteria];
      svc.getConditionFieldDomain.and.returnValue([textCriteria]);
      svc.resolveResponseType.and.returnValue('TEXT');
      formDefSvc.getUserFormDefnConditionNew.and.returnValue(of({
        FieldType: { OID: 0, Code: '', Name: 'SELECT SINGLE' },
        Dictionary: 'Payer_31' as Dictionary,
      } as UserFormDefnRuleCondition));
      component.onFieldChange({ OID: 10, Code: '', Name: 'Payer' });
      const fieldType = component.condition.get('FieldType')?.value as DictTerm;
      expect(fieldType?.Name).toBe('SELECT SINGLE');
    });

    it('should update Dictionary when server returns a different dictionary', () => {
      component.criteria = [makeCriteria(10, 'Payer', 'SELECT SINGLE', { DictionaryNumber: null })];
      svc.getConditionFieldDomain.and.returnValue(component.criteria);
      formDefSvc.getUserFormDefnConditionNew.and.returnValue(of({
        FieldType: { OID: 0, Code: '', Name: 'SELECT SINGLE' },
        Dictionary: 'Payer_31' as Dictionary,
      } as UserFormDefnRuleCondition));
      component.onFieldChange({ OID: 10, Code: '', Name: 'Payer' });
      expect(component.condition.get('Dictionary')?.value).toBe('Payer_31');
    });

    it('should rebuild picker domains when server response changes FieldType', () => {
      const textCriteria = makeCriteria(10, 'Payer', 'TEXT', { DictionaryNumber: null });
      component.criteria = [textCriteria];
      svc.getConditionFieldDomain.and.returnValue([textCriteria]);
      svc.resolveResponseType.and.returnValue('TEXT');
      formDefSvc.getUserFormDefnConditionNew.and.returnValue(of({
        FieldType: { OID: 0, Code: '', Name: 'SELECT SINGLE' },
        Dictionary: 'Payer_31' as Dictionary,
      } as UserFormDefnRuleCondition));
      const rebuildSpy = spyOn<any>(component, 'rebuildPickerDomains').and.callThrough();
      component.onFieldChange({ OID: 10, Code: '', Name: 'Payer' });
      expect(rebuildSpy.calls.count()).toBeGreaterThanOrEqual(2);
    });

    it('should not update when server returns same FieldType and Dictionary', () => {
      formDefSvc.getUserFormDefnConditionNew.and.returnValue(of({
        FieldType: { OID: 0, Code: '', Name: 'SELECT SINGLE' },
        Dictionary: 'Payer_31' as Dictionary,
      } as UserFormDefnRuleCondition));
      const rebuildSpy = spyOn<any>(component, 'rebuildPickerDomains').and.callThrough();
      component.onFieldChange({ OID: 10, Code: '', Name: 'Payer' });
      expect(rebuildSpy.calls.count()).toBe(1);
    });

    it('should not call the API when fieldId is 0', () => {
      formDefSvc.getUserFormDefnConditionNew.calls.reset();
      component.onFieldChange({ OID: 0, Code: '', Name: 'Unknown' });
      expect(formDefSvc.getUserFormDefnConditionNew).not.toHaveBeenCalled();
    });

    it('should not call the API when workId is 0', () => {
      (svc.condDictWorkId as any).set(0);
      formDefSvc.getUserFormDefnConditionNew.calls.reset();
      component.onFieldChange({ OID: 10, Code: '', Name: 'Payer' });
      expect(formDefSvc.getUserFormDefnConditionNew).not.toHaveBeenCalled();
    });

    it('should handle null response gracefully', () => {
      formDefSvc.getUserFormDefnConditionNew.and.returnValue(of(null as any));
      expect(() => component.onFieldChange({ OID: 10, Code: '', Name: 'Payer' })).not.toThrow();
    });

    it('should handle response with empty FieldType gracefully', () => {
      formDefSvc.getUserFormDefnConditionNew.and.returnValue(of({
        FieldType: null,
        Dictionary: 'Payer_31' as Dictionary,
      } as UserFormDefnRuleCondition));
      component.onFieldChange({ OID: 10, Code: '', Name: 'Payer' });
      const fieldType = component.condition.get('FieldType')?.value as DictTerm;
      expect(fieldType?.Name).toBe('SELECT SINGLE');
    });

    it('should store SetItems when server returns them', () => {
      const setItems = [
        { ExternalValue: 'FEMALE', InternalValue: 'F' },
        { ExternalValue: 'MALE', InternalValue: 'M' },
      ];
      formDefSvc.getUserFormDefnConditionNew.and.returnValue(of({
        FieldType: { OID: 0, Code: '', Name: 'SET' },
        Dictionary: null,
        SetItems: setItems,
      } as UserFormDefnRuleCondition));
      const textCriteria = makeCriteria(10, 'Sex', 'TEXT');
      component.criteria = [textCriteria];
      svc.getConditionFieldDomain.and.returnValue([textCriteria]);
      svc.resolveResponseType.and.returnValue('TEXT');
      component.onFieldChange({ OID: 10, Code: '', Name: 'Sex' });
      expect(component.condition.get('SetItems')?.value).toEqual(setItems);
    });

    it('should not store SetItems when server returns empty array', () => {
      formDefSvc.getUserFormDefnConditionNew.and.returnValue(of({
        FieldType: { OID: 0, Code: '', Name: 'SELECT SINGLE' },
        Dictionary: 'Payer_31' as Dictionary,
        SetItems: [],
      } as UserFormDefnRuleCondition));
      component.onFieldChange({ OID: 10, Code: '', Name: 'Payer' });
      expect(component.condition.get('SetItems')?.value).toBeNull();
    });

    it('should rebuild picker domains when SetItems arrive', () => {
      const textCriteria = makeCriteria(10, 'Sex', 'TEXT');
      component.criteria = [textCriteria];
      svc.getConditionFieldDomain.and.returnValue([textCriteria]);
      svc.resolveResponseType.and.returnValue('TEXT');
      formDefSvc.getUserFormDefnConditionNew.and.returnValue(of({
        FieldType: { OID: 0, Code: '', Name: 'SET' },
        SetItems: [{ ExternalValue: 'FEMALE', InternalValue: 'F' }],
      } as UserFormDefnRuleCondition));
      const rebuildSpy = spyOn<any>(component, 'rebuildPickerDomains').and.callThrough();
      component.onFieldChange({ OID: 10, Code: '', Name: 'Sex' });
      expect(rebuildSpy.calls.count()).toBeGreaterThanOrEqual(2);
    });
  });

  // =========================================================================
  // rebuildPickerDomains — SET fixedValueOptions from SetItems
  // =========================================================================

  describe('rebuildPickerDomains — SET fixedValueOptions', () => {
    it('should populate fixedValueOptions from SetItems when responseType is SET', () => {
      const setItems = [
        { ExternalValue: 'FEMALE', InternalValue: 'F' },
        { ExternalValue: 'MALE', InternalValue: 'M' },
        { ExternalValue: 'UNKNOWN', InternalValue: 'U' },
      ];
      component.condition = makeCondition({ FieldID: 10, SetItems: setItems,
        FieldType: { OID: 0, Code: '', Name: 'SET' } });
      component.criteria = [makeCriteria(10, 'Sex', 'SET')];
      svc.getConditionFieldDomain.and.returnValue(component.criteria);
      svc.resolveResponseType.and.returnValue('SET');
      svc.conditionValueKind.and.returnValue('select');
      component['rebuildPickerDomains']();
      expect(component.fixedValueOptions.length).toBe(3);
      expect(component.fixedValueOptions[0].key).toBe('FEMALE');
      expect(component.fixedValueOptions[1].key).toBe('MALE');
      expect(component.fixedValueOptions[2].key).toBe('UNKNOWN');
    });

    it('should filter out SetItems with null ExternalValue', () => {
      const setItems = [
        { ExternalValue: 'FEMALE', InternalValue: 'F' },
        { ExternalValue: null, InternalValue: 'X' } as any,
        { ExternalValue: 'MALE', InternalValue: 'M' },
      ];
      component.condition = makeCondition({ FieldID: 10, SetItems: setItems,
        FieldType: { OID: 0, Code: '', Name: 'SET' } });
      component.criteria = [makeCriteria(10, 'Sex', 'SET')];
      svc.getConditionFieldDomain.and.returnValue(component.criteria);
      svc.resolveResponseType.and.returnValue('SET');
      svc.conditionValueKind.and.returnValue('select');
      component['rebuildPickerDomains']();
      expect(component.fixedValueOptions.length).toBe(2);
    });

    it('should not populate fixedValueOptions from SetItems when responseType is not SET', () => {
      component.condition = makeCondition({ FieldID: 10,
        SetItems: [{ ExternalValue: 'FEMALE', InternalValue: 'F' }],
        FieldType: { OID: 0, Code: '', Name: 'TEXT' } });
      component.criteria = [makeCriteria(10, 'Field', 'TEXT')];
      svc.getConditionFieldDomain.and.returnValue(component.criteria);
      svc.resolveResponseType.and.returnValue('TEXT');
      component['rebuildPickerDomains']();
      expect(component.fixedValueOptions.length).toBe(0);
    });

    it('should not populate fixedValueOptions from SetItems when SetItems is empty', () => {
      component.condition = makeCondition({ FieldID: 10, SetItems: [],
        FieldType: { OID: 0, Code: '', Name: 'SET' } });
      component.criteria = [makeCriteria(10, 'Sex', 'SET')];
      svc.getConditionFieldDomain.and.returnValue(component.criteria);
      svc.resolveResponseType.and.returnValue('SET');
      svc.conditionValueKind.and.returnValue('select');
      component['rebuildPickerDomains']();
      expect(component.fixedValueOptions.length).toBe(0);
    });

    it('should use fixedValueOptions from service when response type is YES/NO (not SET)', () => {
      component.condition = makeCondition({ FieldID: 10,
        FieldType: { OID: 0, Code: '', Name: 'YES/NO' } });
      component.criteria = [makeCriteria(10, 'Active', 'YES/NO')];
      svc.getConditionFieldDomain.and.returnValue(component.criteria);
      svc.resolveResponseType.and.returnValue('YES/NO');
      svc.getFixedValueOptions.and.returnValue([{ key: 'Yes', text: 'Yes' }, { key: 'No', text: 'No' }]);
      svc.conditionValueKind.and.returnValue('select');
      component['rebuildPickerDomains']();
      expect(component.fixedValueOptions.length).toBe(2);
      expect(component.fixedValueOptions[0].key).toBe('Yes');
    });
  });

  // =========================================================================
  // applyConditionNewResponse (private)
  // =========================================================================

  describe('applyConditionNewResponse (private)', () => {
    it('should update FieldType when server returns a different value', () => {
      component.condition = makeCondition({ FieldID: 10 });
      component['applyConditionNewResponse'](
        { FieldType: { OID: 0, Code: '', Name: 'SELECT SINGLE' } },
        'TEXT',
        undefined
      );
      expect((component.condition.get('FieldType')?.value as DictTerm)?.Name).toBe('SELECT SINGLE');
    });

    it('should not update FieldType when server returns the same value', () => {
      component.condition = makeCondition({ FieldID: 10, FieldType: { OID: 0, Code: '', Name: 'TEXT' } });
      const spy = spyOn<any>(component, 'rebuildPickerDomains').and.stub();
      component['applyConditionNewResponse'](
        { FieldType: { OID: 0, Code: '', Name: 'TEXT' } },
        'TEXT',
        undefined
      );
      expect(spy).not.toHaveBeenCalled();
    });

    it('should not update FieldType when server returns empty string', () => {
      component.condition = makeCondition({ FieldID: 10, FieldType: { OID: 0, Code: '', Name: 'TEXT' } });
      const spy = spyOn<any>(component, 'rebuildPickerDomains').and.stub();
      component['applyConditionNewResponse'](
        { FieldType: { OID: 0, Code: '', Name: '' } },
        'TEXT',
        undefined
      );
      expect(spy).not.toHaveBeenCalled();
    });

    it('should update Dictionary when server returns a different value', () => {
      component.condition = makeCondition({ FieldID: 10 });
      component['applyConditionNewResponse'](
        { Dictionary: 'Payer_31' as Dictionary },
        'TEXT',
        makeCriteria(10, 'F', 'TEXT', { DictionaryNumber: null })
      );
      expect(component.condition.get('Dictionary')?.value).toBe('Payer_31');
    });

    it('should not update Dictionary when server returns same as pickedRow', () => {
      component.condition = makeCondition({ FieldID: 10 });
      const spy = spyOn<any>(component, 'rebuildPickerDomains').and.stub();
      component['applyConditionNewResponse'](
        { Dictionary: 'Payer_31' as Dictionary },
        'TEXT',
        makeCriteria(10, 'F', 'TEXT', { DictionaryNumber: 'Payer_31' })
      );
      expect(spy).not.toHaveBeenCalled();
    });

    it('should store SetItems when server returns non-empty array', () => {
      component.condition = makeCondition({ FieldID: 10 });
      const setItems = [{ ExternalValue: 'F', InternalValue: 'F' }];
      component['applyConditionNewResponse'](
        { SetItems: setItems },
        'TEXT',
        undefined
      );
      expect(component.condition.get('SetItems')?.value).toEqual(setItems);
    });

    it('should not store SetItems when server returns null', () => {
      component.condition = makeCondition({ FieldID: 10 });
      const spy = spyOn<any>(component, 'rebuildPickerDomains').and.stub();
      component['applyConditionNewResponse'](
        { SetItems: null },
        'TEXT',
        undefined
      );
      expect(spy).not.toHaveBeenCalled();
    });

    it('should call rebuildPickerDomains and markForCheck when any field changed', () => {
      component.condition = makeCondition({ FieldID: 10 });
      const rebuildSpy = spyOn<any>(component, 'rebuildPickerDomains').and.stub();
      const cdSpy = spyOn(component['cdRef'], 'markForCheck');
      component['applyConditionNewResponse'](
        { FieldType: { OID: 0, Code: '', Name: 'SET' }, SetItems: [{ ExternalValue: 'A', InternalValue: 'a' }] },
        'TEXT',
        undefined
      );
      expect(rebuildSpy).toHaveBeenCalled();
      expect(cdSpy).toHaveBeenCalled();
    });
  });

  // =========================================================================
  // fieldPickSubject — switchMap cancellation
  // =========================================================================

  describe('fieldPickSubject — switchMap cancellation', () => {
    it('should cancel the previous request when a new field is picked rapidly', () => {
      const firstCriteria = makeCriteria(10, 'Payer', 'TEXT', { DictionaryNumber: null });
      const secondCriteria = makeCriteria(20, 'Race', 'TEXT', { DictionaryNumber: null });
      component.criteria = [firstCriteria, secondCriteria];
      svc.getConditionFieldDomain.and.returnValue([firstCriteria, secondCriteria]);
      svc.resolveResponseType.and.returnValue('TEXT');
      (svc.condDictWorkId as any).set(99);

      const deferred = new Subject<any>();
      const immediate = of({
        FieldType: { OID: 0, Code: '', Name: 'SELECT SINGLE' },
        Dictionary: 'Race_166' as Dictionary,
      });

      // First call returns a deferred (never-completing) observable; second returns immediately
      formDefSvc.getUserFormDefnConditionNew.and.returnValues(deferred, immediate);

      // Pick field A (request starts but hasn't resolved)
      component.condition = makeCondition({ FieldID: 0, Operator: RuleOperator.None });
      component.onFieldChange({ OID: 10, Code: '', Name: 'Payer' });

      // Pick field B immediately (should cancel field A's request via switchMap)
      component.onFieldChange({ OID: 20, Code: '', Name: 'Race' });

      // Field A's late response arrives — should be ignored because switchMap unsubscribed
      deferred.next({
        FieldType: { OID: 0, Code: '', Name: 'STALE' },
        Dictionary: 'Payer_31' as Dictionary,
      });
      deferred.complete();

      // The condition should have Race's data, not Payer's stale response
      const fieldType = component.condition.get('FieldType')?.value as DictTerm;
      expect(fieldType?.Name).toBe('SELECT SINGLE');
      expect(component.condition.get('Dictionary')?.value).toBe('Race_166');
    });
  });

  // =========================================================================
  // Defensive fallbacks — null/absent model values
  // =========================================================================

  describe('defensive fallbacks', () => {
    /** A condition with no `Values` FormArray, so `valuesArray` is undefined. */
    function makeConditionWithoutValues(): FormGroup {
      const cond = makeCondition({ Operator: RuleOperator.None });
      cond.removeControl('Values');
      return cond;
    }

    it('should not treat a null response type as SET', () => {
      svc.resolveResponseType.and.returnValue(null as never);
      component.condition = makeCondition({ SetItems: [{ ExternalValue: 'A', InternalValue: 'a' }] });
      component['rebuildPickerDomains']();
      expect(component.fixedValueOptions).toEqual([]);
    });

    it('should yield no options for a SET field with no SetItems', () => {
      svc.resolveResponseType.and.returnValue('SET');
      component.condition = makeCondition({ SetItems: null });
      component['rebuildPickerDomains']();
      expect(component.fixedValueOptions).toEqual([]);
    });

    it('should fall back to an empty key/text when ExternalValue reads undefined after passing the filter', () => {
      // `ExternalValue` is read once by the `!= null` filter and twice by the map; a getter that only
      // answers the first read reaches the map's `?? ''` fallbacks.
      let reads = 0;
      const item = { get ExternalValue(): string | undefined { return reads++ === 0 ? 'A' : undefined; } };
      svc.resolveResponseType.and.returnValue('SET');
      component.condition = makeCondition();
      component.condition.get('SetItems')!.setValue([item]);
      component['rebuildPickerDomains']();
      expect(component.fixedValueOptions).toEqual([{ key: '', text: '' }]);
    });

    it('should treat terms with no OID/Name/Code as equal in stableFieldTerm', () => {
      const prev = {} as DictTerm;
      component['lastFieldTerm'] = prev;
      expect(component['stableFieldTerm']({} as DictTerm)).toBe(prev);
    });

    it('should report an unconfigured condition when there is no operator and no Values array', () => {
      component.condition = makeConditionWithoutValues();
      expect(component['conditionIsConfigured']()).toBeFalse();
    });

    it('should resolve the clear-condition confirm as false when the modal ref has no onHide', () => {
      modalSvc.show.and.returnValue({} as never);
      let result: boolean | undefined;
      component['confirmClearCondition']().subscribe((v) => (result = v));
      expect(result).toBeFalse();
    });

    it('should complete the mandatory-field warning at once when the modal ref has no onHide', () => {
      modalSvc.show.and.returnValue({} as never);
      let emitted = false;
      component['showFieldMandatoryWarning']().subscribe(() => (emitted = true));
      expect(emitted).toBeTrue();
    });

    it('should re-push the held field term into the field picker on revert', () => {
      component.condition = makeCondition({ FieldTerm: { OID: 3, Code: '', Name: 'Old' } });
      const dict = { value: null as DictTerm | null };
      component['fieldDict'] = dict as never;
      component['revertFieldPick']();
      expect(dict.value?.Name).toBe('Old');
    });

    it('should clear the value row when an empty code replaces a held categorical code', () => {
      component.condition = makeCondition({ Values: [{ UserEntered: 'Held', FieldID: 4 }] });
      component.onDictLocalValueChange(0, { OID: 0, Code: '', Name: '' });
      const row = component.valuesArray.at(0);
      expect(row.get('FieldTerm')!.value).toBeNull();
      expect(row.get('FieldID')!.value).toBe(0);
      expect(row.get('UserEntered')!.value).toBe('');
    });

    it('should write a select pick over a null UserEntered', () => {
      component.condition = makeCondition();
      component.valuesArray.at(0).get('UserEntered')!.setValue(null);
      component.onSelectValueChange(0, 'Yes');
      expect(component.valuesArray.at(0).get('UserEntered')!.value).toBe('Yes');
    });

    it('should treat null elapsed parts as empty', () => {
      component.condition = makeCondition({ Values: [{ UserEntered: '5' }] });
      const row = component.valuesArray.at(0) as FormGroup;
      row.addControl('ElapsedPart1', new FormControl(null));
      row.addControl('ElapsedPart2', new FormControl(null));
      component.onElapsedPartChange(0);
      expect(row.get('UserEntered')!.value).toBe('');
    });

    it('should fold no held rows into the categorical options when a dictionary condition has no Values array', () => {
      svc.conditionValueKind.and.returnValue('dictionary');
      svc.getCategoricalValueOptions.and.returnValue([{ key: 'A', text: 'A' }]);
      component.condition = makeConditionWithoutValues();
      component['refreshCategoricalOptions']();
      expect(component.categoricalValueOptions).toEqual([{ key: 'A', text: 'A' }]);
    });
  });
});
