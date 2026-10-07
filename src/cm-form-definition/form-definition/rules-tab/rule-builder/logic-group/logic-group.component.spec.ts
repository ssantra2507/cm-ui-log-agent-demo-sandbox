import { NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { LogicGroupComponent } from './logic-group.component';
import { RulesTabService, LOGICAL_AND, LOGICAL_OR } from 'src/cm-services/core/rules-tab.service';
import { RuleOperator } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeLeaf(overrides: Record<string, any> = {}): FormGroup {
  return new FormGroup({
    Operator: new FormControl(overrides['Operator'] ?? RuleOperator.Equal),
    FieldID: new FormControl(overrides['FieldID'] ?? 1),
    LogicalOperator: new FormControl(overrides['LogicalOperator'] ?? LOGICAL_AND),
    ExpandNode: new FormControl(overrides['ExpandNode'] ?? true),
    GroupName: new FormControl(overrides['GroupName'] ?? ''),
    Conditions: new FormArray([]),
  });
}

function makeGroupNode(children: FormGroup[] = [], overrides: Record<string, any> = {}): FormGroup {
  return new FormGroup({
    Operator: new FormControl(RuleOperator.Group),
    FieldID: new FormControl(0),
    LogicalOperator: new FormControl(overrides['LogicalOperator'] ?? LOGICAL_AND),
    ExpandNode: new FormControl(overrides['ExpandNode'] ?? true),
    GroupName: new FormControl(overrides['GroupName'] ?? 'Test Group'),
    Conditions: new FormArray(children),
  });
}

// ---------------------------------------------------------------------------
// Spec
// ---------------------------------------------------------------------------

describe('LogicGroupComponent', () => {
  let component: LogicGroupComponent;
  let fixture: ComponentFixture<LogicGroupComponent>;
  let svc: jasmine.SpyObj<RulesTabService>;

  beforeEach(async () => {
    svc = jasmine.createSpyObj<RulesTabService>('RulesTabService', [
      'buildConditionGroup',
      'buildGroupCondition',
      'getGroupBlockMessage',
    ], {
      revealErrorsTick: signal<number>(0),
    });

    svc.getGroupBlockMessage.and.returnValue('');
    svc.buildConditionGroup.and.callFake(() => makeLeaf({ FieldID: 0, Operator: null }));
    svc.buildGroupCondition.and.callFake((count: number, op?: string) =>
      makeGroupNode([], { GroupName: `New Group Condition ${count + 1}`, LogicalOperator: op ?? LOGICAL_AND })
    );

    await TestBed.configureTestingModule({
      imports: [LogicGroupComponent, ReactiveFormsModule],
      providers: [{ provide: RulesTabService, useValue: svc }],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(LogicGroupComponent);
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

    it('should default readOnly to false', () => {
      expect(component.readOnly).toBeFalse();
    });

    it('should default criteria to empty array', () => {
      expect(component.criteria).toEqual([]);
    });

    it('should default eventType to empty string', () => {
      expect(component.eventType).toBe('');
    });

    it('should default groupId to cm-fd-root', () => {
      expect(component.groupId).toBe('cm-fd-root');
    });

    it('should expose RuleOperator', () => {
      expect(component.ruleOperator).toBe(RuleOperator);
    });
  });

  // =========================================================================
  // READERS
  // =========================================================================

  describe('conditionsOf', () => {
    it('should return the Conditions FormArray of the node', () => {
      const child = makeLeaf();
      const group = makeGroupNode([child]);
      const result = component.conditionsOf(group);
      expect(result).toBeInstanceOf(FormArray);
      expect(result.length).toBe(1);
    });

    it('should return falsy when node is null', () => {
      expect(component.conditionsOf(null as any)).toBeFalsy();
    });
  });

  describe('isExpanded', () => {
    it('should return true when ExpandNode is true', () => {
      expect(component.isExpanded(makeGroupNode([], { ExpandNode: true }))).toBeTrue();
    });

    it('should return false when ExpandNode is false', () => {
      expect(component.isExpanded(makeGroupNode([], { ExpandNode: false }))).toBeFalse();
    });

    it('should return true when ExpandNode is null (default behavior)', () => {
      const node = new FormGroup({ ExpandNode: new FormControl(null) });
      expect(component.isExpanded(node)).toBeTrue();
    });

    it('should return true when node is null', () => {
      expect(component.isExpanded(null as any)).toBeTrue();
    });
  });

  describe('logicalOperatorOf', () => {
    it('should return And when set to And', () => {
      expect(component.logicalOperatorOf(makeGroupNode([], { LogicalOperator: LOGICAL_AND }))).toBe(LOGICAL_AND);
    });

    it('should return Or when set to Or', () => {
      expect(component.logicalOperatorOf(makeGroupNode([], { LogicalOperator: LOGICAL_OR }))).toBe(LOGICAL_OR);
    });

    it('should default to And when value is falsy', () => {
      const node = new FormGroup({ LogicalOperator: new FormControl('') });
      expect(component.logicalOperatorOf(node)).toBe(LOGICAL_AND);
    });

    it('should default to And when node is null', () => {
      expect(component.logicalOperatorOf(null as any)).toBe(LOGICAL_AND);
    });
  });

  describe('isGroupNode', () => {
    it('should return true when Operator is Group', () => {
      expect(component.isGroupNode(makeGroupNode())).toBeTrue();
    });

    it('should return false when Operator is not Group', () => {
      expect(component.isGroupNode(makeLeaf())).toBeFalse();
    });

    it('should return false when node is null', () => {
      expect(component.isGroupNode(null as any)).toBeFalse();
    });
  });

  describe('groupNameOf', () => {
    it('should return the GroupName value', () => {
      expect(component.groupNameOf(makeGroupNode([], { GroupName: 'My Group' }))).toBe('My Group');
    });

    it('should return "Group condition" when GroupName is empty', () => {
      expect(component.groupNameOf(makeGroupNode([], { GroupName: '' }))).toBe('Group condition');
    });

    it('should return "Group condition" when node is null', () => {
      expect(component.groupNameOf(null as any)).toBe('Group condition');
    });
  });

  describe('validationError', () => {
    // Same validator the service puts on GroupName (`rules-tab.service.ts` buildConditionGroup).
    const groupNameControl = (value: string) =>
      new FormControl(value, { validators: [new CMValidators().noInvalidGroupNameCharacters()] });

    it('should return the invalid-character message when GroupName contains ~', () => {
      expect(component.validationError(groupNameControl('New Group Condition 1 ~'))).toBe('Cannot contain ~');
    });

    ['@', '=', '\\', '^', '`', '~'].forEach((char) => {
      it(`should flag ${char} as invalid in GroupName`, () => {
        expect(component.validationError(groupNameControl(`Group ${char} 1`))).toBe(`Cannot contain ${char}`);
      });
    });

    it('should name every invalid character present', () => {
      expect(component.validationError(groupNameControl('a^b~c'))).toBe('Cannot contain ^ or ~');
      expect(component.validationError(groupNameControl('a@b=c`d'))).toBe('Cannot contain @, =, or `');
    });

    it('should return no message for a valid GroupName', () => {
      expect(component.validationError(groupNameControl('New Group Condition 1'))).toBeFalsy();
    });

    it('should return empty string when the control is null', () => {
      expect(component.validationError(null)).toBe('');
    });
  });

  describe('childCountLabel', () => {
    it('should return "0 conditions" for empty group', () => {
      expect(component.childCountLabel(makeGroupNode([]))).toBe('0 conditions');
    });

    it('should return "1 condition" for single child', () => {
      expect(component.childCountLabel(makeGroupNode([makeLeaf()]))).toBe('1 condition');
    });

    it('should return "3 conditions" for three children', () => {
      expect(component.childCountLabel(makeGroupNode([makeLeaf(), makeLeaf(), makeLeaf()]))).toBe('3 conditions');
    });

    it('should return "0 conditions" for null node', () => {
      expect(component.childCountLabel(null as any)).toBe('0 conditions');
    });
  });

  // =========================================================================
  // MUTATORS
  // =========================================================================

  describe('toggleExpand', () => {
    it('should toggle ExpandNode from true to false', () => {
      const node = makeGroupNode([], { ExpandNode: true });
      component.toggleExpand(node);
      expect(node.get('ExpandNode')!.value).toBeFalse();
    });

    it('should toggle ExpandNode from false to true', () => {
      const node = makeGroupNode([], { ExpandNode: false });
      component.toggleExpand(node);
      expect(node.get('ExpandNode')!.value).toBeTrue();
    });

    it('should not throw when node is null', () => {
      expect(() => component.toggleExpand(null as any)).not.toThrow();
    });

    it('should stop the click bubbling to the view-mode click-to-edit handler', () => {
      const node = makeGroupNode([], { ExpandNode: true });
      const event = new MouseEvent('click');
      const stopSpy = spyOn(event, 'stopPropagation');
      component.toggleExpand(node, event);
      expect(stopSpy).toHaveBeenCalled();
      expect(node.get('ExpandNode')!.value).toBeFalse();
    });

    it('should not collapse a group whose GroupName is invalid', () => {
      const node = makeGroupNode([], { ExpandNode: true });
      node.get('GroupName')!.setErrors({ invalidCacheCharacters: true });
      component.toggleExpand(node);
      expect(node.get('ExpandNode')!.value).toBeTrue();
    });

    it('should not collapse a group with an invalid descendant condition', () => {
      const leaf = makeLeaf();
      leaf.get('FieldID')!.setErrors({ required: true });
      const node = makeGroupNode([leaf], { ExpandNode: true });
      component.toggleExpand(node);
      expect(node.get('ExpandNode')!.value).toBeTrue();
    });

    it('should still expand a collapsed group that is invalid', () => {
      const node = makeGroupNode([], { ExpandNode: false });
      node.get('GroupName')!.setErrors({ invalidCacheCharacters: true });
      component.toggleExpand(node);
      expect(node.get('ExpandNode')!.value).toBeTrue();
    });
  });

  describe('canCollapse', () => {
    it('should be true for a valid group', () => {
      expect(component.canCollapse(makeGroupNode())).toBeTrue();
    });

    it('should be false when a condition in the group fails the mandatory-field gate', () => {
      svc.getGroupBlockMessage.and.returnValue('Field name is mandatory.');
      expect(component.canCollapse(makeGroupNode())).toBeFalse();
    });

    it('should be false when the group is invalid', () => {
      const node = makeGroupNode();
      node.get('GroupName')!.setErrors({ invalidCacheCharacters: true });
      expect(component.canCollapse(node)).toBeFalse();
    });
  });

  describe('setLogicalOperator', () => {
    it('should set the LogicalOperator value on the node', () => {
      const node = makeGroupNode([], { LogicalOperator: LOGICAL_AND });
      const spy = spyOn(component.treeChanged, 'emit');
      component.setLogicalOperator(node, LOGICAL_OR);
      expect(node.get('LogicalOperator')!.value).toBe(LOGICAL_OR);
      expect(node.dirty).toBeTrue();
      expect(spy).toHaveBeenCalled();
    });

    it('should not throw when node is null', () => {
      expect(() => component.setLogicalOperator(null as any, LOGICAL_OR)).not.toThrow();
    });

    it('should change only the targeted junction, leaving sibling connectives untouched (D-16)', () => {
      const second = makeLeaf();
      const third = makeLeaf();
      second.get('LogicalOperator')!.setValue(LOGICAL_AND);
      third.get('LogicalOperator')!.setValue(LOGICAL_AND);
      const parent = makeGroupNode([makeLeaf(), second, third], { LogicalOperator: LOGICAL_AND });
      component.setLogicalOperator(third, LOGICAL_OR);
      expect(third.get('LogicalOperator')!.value).toBe(LOGICAL_OR);
      expect(second.get('LogicalOperator')!.value).toBe(LOGICAL_AND);
      expect(parent.get('LogicalOperator')!.value).toBe(LOGICAL_AND);
    });
  });

  describe('addCondition', () => {
    it('should push a new condition into the node and emit treeChanged', () => {
      const node = makeGroupNode([makeLeaf()]);
      const spy = spyOn(component.treeChanged, 'emit');
      component.addCondition(node);
      expect(component.conditionsOf(node).length).toBe(2);
      expect(svc.buildConditionGroup).toHaveBeenCalled();
      expect(node.dirty).toBeTrue();
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('addGroup', () => {
    it('should push a new group with a seeded empty condition and emit treeChanged', () => {
      const node = makeGroupNode([]);
      const spy = spyOn(component.treeChanged, 'emit');
      component.addGroup(node);
      const conditions = component.conditionsOf(node);
      expect(conditions.length).toBe(1);
      const nested = conditions.at(0) as FormGroup;
      expect(nested.get('Operator')!.value).toBe(RuleOperator.Group);
      expect(component.conditionsOf(nested).length).toBe(1);
      expect(svc.buildGroupCondition).toHaveBeenCalled();
      expect(spy).toHaveBeenCalled();
    });

    it('should count existing groups when naming the new group', () => {
      const existingGroup = makeGroupNode([], { GroupName: 'Existing' });
      const node = makeGroupNode([existingGroup]);
      component.addGroup(node);
      expect(svc.buildGroupCondition).toHaveBeenCalledWith(1);
    });

    it('should not inherit the parent logical operator (per-junction, D-16)', () => {
      const node = makeGroupNode([], { LogicalOperator: LOGICAL_OR });
      component.addGroup(node);
      expect(svc.buildGroupCondition).toHaveBeenCalledWith(0);
    });
  });

  describe('removeAt', () => {
    it('should remove the child at the given index and emit treeChanged', () => {
      const child1 = makeLeaf();
      const child2 = makeLeaf();
      const node = makeGroupNode([child1, child2]);
      const spy = spyOn(component.treeChanged, 'emit');
      component.removeAt(node, 0);
      expect(component.conditionsOf(node).length).toBe(1);
      expect(component.conditionsOf(node).at(0)).toBe(child2);
      expect(node.dirty).toBeTrue();
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('duplicateAt', () => {
    it('should clone and insert the child after the source', () => {
      const child = makeLeaf({ FieldID: 42 });
      const node = makeGroupNode([child]);
      const spy = spyOn(component.treeChanged, 'emit');
      component.duplicateAt(node, 0);
      expect(component.conditionsOf(node).length).toBe(2);
      expect(svc.buildConditionGroup).toHaveBeenCalled();
      expect(node.dirty).toBeTrue();
      expect(spy).toHaveBeenCalled();
    });

    it('should not clone a condition that has a validation error', () => {
      const child = makeLeaf();
      child.get('GroupName')!.setErrors({ invalidCacheCharacters: '~' });
      const node = makeGroupNode([child]);
      const spy = spyOn(component.treeChanged, 'emit');
      component.duplicateAt(node, 0);
      expect(component.conditionsOf(node).length).toBe(1);
      expect(spy).not.toHaveBeenCalled();
    });

    it('should not clone a condition with a validator error', () => {
      const child = makeLeaf();
      child.get('GroupName')!.setErrors({ invalidCacheCharacters: '~' });
      const node = makeGroupNode([child]);
      component.duplicateAt(node, 0);
      expect(component.conditionsOf(node).length).toBe(1);
    });

    it('should not clone a condition failing a mandatory check', () => {
      svc.getGroupBlockMessage.and.returnValue('Condition is required');
      const node = makeGroupNode([makeLeaf()]);
      component.duplicateAt(node, 0);
      expect(component.conditionsOf(node).length).toBe(1);
    });

    it('should return early when the child at the index does not exist', () => {
      const node = makeGroupNode([]);
      const spy = spyOn(component.treeChanged, 'emit');
      component.duplicateAt(node, 5);
      expect(spy).not.toHaveBeenCalled();
    });

    it('should use getRawValue so disabled controls are included', () => {
      const child = makeLeaf({ FieldID: 7 });
      child.get('FieldID')!.disable();
      const node = makeGroupNode([child]);
      component.duplicateAt(node, 0);
      const capturedArg = svc.buildConditionGroup.calls.mostRecent().args[0] as any;
      expect(capturedArg.FieldID).toBe(7);
    });
  });

  describe('dropCondition', () => {
    it('should reorder conditions when indices differ', () => {
      const child1 = makeLeaf({ FieldID: 1 });
      const child2 = makeLeaf({ FieldID: 2 });
      const child3 = makeLeaf({ FieldID: 3 });
      const node = makeGroupNode([child1, child2, child3]);
      const spy = spyOn(component.treeChanged, 'emit');

      component.dropCondition(node, { previousIndex: 0, currentIndex: 2 } as any);

      const conditions = component.conditionsOf(node);
      expect(conditions.at(0)).toBe(child2);
      expect(conditions.at(1)).toBe(child3);
      expect(conditions.at(2)).toBe(child1);
      expect(node.dirty).toBeTrue();
      expect(spy).toHaveBeenCalled();
    });

    it('should no-op when previousIndex equals currentIndex', () => {
      const node = makeGroupNode([makeLeaf()]);
      const spy = spyOn(component.treeChanged, 'emit');
      component.dropCondition(node, { previousIndex: 0, currentIndex: 0 } as any);
      expect(spy).not.toHaveBeenCalled();
    });

    it('should no-op when readOnly is true', () => {
      component.readOnly = true;
      const node = makeGroupNode([makeLeaf(), makeLeaf()]);
      const spy = spyOn(component.treeChanged, 'emit');
      component.dropCondition(node, { previousIndex: 0, currentIndex: 1 } as any);
      expect(spy).not.toHaveBeenCalled();
    });

    it('should rebuild the FormArray via clear + push after reorder', () => {
      const child1 = makeLeaf({ FieldID: 10 });
      const child2 = makeLeaf({ FieldID: 20 });
      const node = makeGroupNode([child1, child2]);
      const conditions = component.conditionsOf(node);
      spyOn(conditions, 'clear').and.callThrough();
      spyOn(conditions, 'push').and.callThrough();

      component.dropCondition(node, { previousIndex: 0, currentIndex: 1 } as any);

      expect(conditions.clear).toHaveBeenCalled();
      expect(conditions.push).toHaveBeenCalledTimes(2);
      expect(conditions.at(0)).toBe(child2);
      expect(conditions.at(1)).toBe(child1);
    });

    it('should use empty array fallback when conditions has no controls property', () => {
      const node = makeGroupNode([makeLeaf()]);
      const fakeConditions = { controls: undefined as any, clear: jasmine.createSpy('clear'), push: jasmine.createSpy('push') };
      spyOn(component, 'conditionsOf').and.returnValue(fakeConditions as any);
      const spy = spyOn(component.treeChanged, 'emit');

      component.dropCondition(node, { previousIndex: 0, currentIndex: 1 } as any);

      expect(fakeConditions.clear).toHaveBeenCalled();
      expect(spy).toHaveBeenCalled();
    });
  });

  // =========================================================================
  // CONDITION MENU
  // =========================================================================

  describe('canDuplicate', () => {
    it('should allow a valid, complete condition', () => {
      svc.getGroupBlockMessage.and.returnValue('');
      expect(component.canDuplicate(makeLeaf())).toBeTrue();
    });

    it('should block a condition with a validator error', () => {
      svc.getGroupBlockMessage.and.returnValue('');
      const child = makeLeaf();
      child.get('GroupName')!.setErrors({ invalidCacheCharacters: '~' });
      expect(component.canDuplicate(child)).toBeFalse();
    });

    it('should block a condition failing a mandatory check', () => {
      svc.getGroupBlockMessage.and.returnValue('Field name is required');
      expect(component.canDuplicate(makeLeaf())).toBeFalse();
    });
  });

  describe('conditionMenuItems', () => {
    it('should return Duplicate and Delete items', () => {
      const items = component.conditionMenuItems(true);
      expect(items.length).toBe(2);
      expect((items[0] as any).key).toBe('Duplicate');
      expect((items[1] as any).key).toBe('Delete');
    });

    it('should disable Delete when canDelete is false', () => {
      const items = component.conditionMenuItems(false);
      expect((items[1] as any).disabled).toBeTrue();
    });

    it('should enable Delete when canDelete is true', () => {
      const items = component.conditionMenuItems(true);
      expect((items[1] as any).disabled).toBeFalse();
    });

    it('should enable Duplicate by default', () => {
      expect((component.conditionMenuItems(true)[0] as any).disabled).toBeFalse();
    });

    it('should disable Duplicate when canDuplicate is false (condition has a validation error)', () => {
      expect((component.conditionMenuItems(true, false)[0] as any).disabled).toBeTrue();
    });
  });

  describe('onConditionMenu', () => {
    it('should call duplicateAt for Duplicate key', () => {
      const spy = spyOn(component, 'duplicateAt');
      const node = makeGroupNode([makeLeaf()]);
      component.onConditionMenu(node, 0, 'Duplicate');
      expect(spy).toHaveBeenCalledWith(node, 0);
    });

    it('should call removeAt for Delete key', () => {
      const spy = spyOn(component, 'removeAt');
      const node = makeGroupNode([makeLeaf()]);
      component.onConditionMenu(node, 0, 'Delete');
      expect(spy).toHaveBeenCalledWith(node, 0);
    });

    it('should do nothing for unknown key', () => {
      const dupSpy = spyOn(component, 'duplicateAt');
      const remSpy = spyOn(component, 'removeAt');
      component.onConditionMenu(makeGroupNode(), 0, 'Unknown');
      expect(dupSpy).not.toHaveBeenCalled();
      expect(remSpy).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // PRIVATE — touch
  // =========================================================================

  describe('touch (private, via public methods)', () => {
    it('should mark node dirty and emit treeChanged', () => {
      const node = makeGroupNode([makeLeaf()]);
      const spy = spyOn(component.treeChanged, 'emit');
      component.addCondition(node);
      expect(node.dirty).toBeTrue();
      expect(spy).toHaveBeenCalledTimes(1);
    });
  });

  // =========================================================================
  // PRIVATE — newGroup
  // =========================================================================

  describe('newGroup (private, via addGroup)', () => {
    it('should pass the existing group count only', () => {
      const existingNested = makeGroupNode();
      const parent = makeGroupNode([existingNested, makeLeaf()], { LogicalOperator: LOGICAL_OR });
      component.addGroup(parent);
      expect(svc.buildGroupCondition).toHaveBeenCalledWith(1);
    });

    it('should pass 0 when parent has no existing groups', () => {
      const parent = makeGroupNode([makeLeaf()], { LogicalOperator: LOGICAL_AND });
      component.addGroup(parent);
      expect(svc.buildGroupCondition).toHaveBeenCalledWith(0);
    });

    it('should handle parent with no Conditions control (nullish coalescing fallback)', () => {
      const parent = new FormGroup({ LogicalOperator: new FormControl(LOGICAL_AND) }) as FormGroup;
      svc.buildGroupCondition.and.callFake((count: number, op?: string) =>
        makeGroupNode([], { GroupName: `New Group Condition ${count + 1}`, LogicalOperator: op ?? LOGICAL_AND })
      );
      component.addGroup(parent);
      expect(svc.buildGroupCondition).toHaveBeenCalledWith(0);
    });
  });
});
