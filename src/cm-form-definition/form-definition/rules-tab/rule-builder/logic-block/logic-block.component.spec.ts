import { SimpleChange, SimpleChanges, NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { LogicBlockComponent } from './logic-block.component';
import { RulesTabService, LOGICAL_AND } from 'src/cm-services/core/rules-tab.service';
import { AuthenticationService } from 'src/cm-services/public-api';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { DictTerm, FocusCriteriaDefnCriteria, MidasFunctions, RuleOperator } from 'projects/cm-midas-api';
import { signal } from '@angular/core';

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
    SetItems: new FormControl(null),
    Values: new FormArray(
      (overrides['Values'] ?? [{}]).map((v: any) => makeValueGroup(v))
    ),
    Conditions: new FormArray([]),
  });
}

function makeCriteria(fieldId: number, name: string, responseType: string = 'TEXT'): FocusCriteriaDefnCriteria {
  return {
    FieldID: fieldId,
    Criteria: name,
    ResponseValidation: { OID: 0, Code: '', Name: responseType },
    SystemField: false,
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
    ], {
      condComparisonFields: signal<FocusCriteriaDefnCriteria[]>([]),
      condDictWorkId: signal<number>(0),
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

    authSvc = jasmine.createSpyObj<AuthenticationService>('AuthenticationService', ['getSessionId']);
    (authSvc.getSessionId as jasmine.Spy).and.returnValue('SID123');

    fieldTabSvc = jasmine.createSpyObj<FieldTabService>('FieldTabService', [], {
      functionCode: 'FD' as MidasFunctions,
      workId: 42,
    });

    await TestBed.configureTestingModule({
      imports: [LogicBlockComponent, ReactiveFormsModule],
      providers: [
        { provide: RulesTabService, useValue: svc },
        { provide: AuthenticationService, useValue: authSvc },
        { provide: FieldTabService, useValue: fieldTabSvc },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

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

    it('should set FieldID and FieldTerm on a genuine pick', () => {
      component.condition = makeCondition({ FieldID: 0 });
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(10, 'NewField', 'DATE')]);
      svc.getOperatorsForResponseType.and.returnValue([{ key: RuleOperator.Equal, text: 'Equal' }]);

      component.onFieldChange({ OID: 10, Code: '', Name: 'NewField' });

      expect(component.condition.get('FieldID')!.value).toBe(10);
      expect((component.condition.get('FieldTerm')!.value as DictTerm).Name).toBe('NewField');
      expect(component.condition.dirty).toBeTrue();
    });

    it('should reset values on a genuine pick', () => {
      component.condition = makeCondition({ FieldID: 0, Values: [{ UserEntered: 'old' }] });
      svc.getConditionFieldDomain.and.returnValue([makeCriteria(10, 'New')]);
      svc.getOperatorsForResponseType.and.returnValue([{ key: RuleOperator.Equal, text: 'Equal' }]);

      component.onFieldChange({ OID: 10, Code: '', Name: 'New' });

      expect(component.valuesArray.length).toBe(1);
      expect(component.valuesArray.at(0).get('UserEntered')!.value).toBe('');
    });
  });

  // =========================================================================
  // onValueFieldChange
  // =========================================================================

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

    it('should set DictionaryTerm and clear UserEntered on a genuine pick', () => {
      component.condition = makeCondition({
        Values: [{ DictionaryTerm: null, UserEntered: 'old' }],
      });
      component.onDictLocalValueChange(0, { OID: 1, Code: 'NEW', Name: 'New Val' });
      const group = component.valuesArray.at(0) as FormGroup;
      expect((group.get('DictionaryTerm')!.value as DictTerm).Code).toBe('NEW');
      expect(group.get('UserEntered')!.value).toBe('');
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
  // categoricalValueDict getter
  // =========================================================================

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
});
