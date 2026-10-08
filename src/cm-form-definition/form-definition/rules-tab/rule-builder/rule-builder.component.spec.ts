import { SimpleChange, SimpleChanges, NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Component, Input } from '@angular/core';
import { RuleBuilderComponent } from './rule-builder.component';
import { RuleMessages, RulesTabService } from 'src/cm-services/core/rules-tab.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { RuleAction, RuleOperator } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { LogicContainerComponent } from './logic-container/logic-container.component';

@Component({ selector: 'cm-fd-logic-container', standalone: true, template: '' })
class StubLogicContainerComponent {
  @Input() rule: any;
  @Input() criteria: any;
  @Input() readOnly: any;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeRuleGroup(overrides: Record<string, any> = {}): FormGroup {
  return new FormGroup({
    Name: new FormControl(overrides['Name'] ?? 'Rule A', {
      validators: overrides['nameRequired'] ? [Validators.required] : [],
    }),
    EventType: new FormControl(overrides['EventType'] ?? 'On Load/Change', {
      validators: overrides['eventRequired'] ? [Validators.required] : [],
    }),
    Active: new FormControl(overrides['Active'] ?? true),
    ApplyAlways: new FormControl(overrides['ApplyAlways'] ?? false),
    SystemRule: new FormControl(overrides['SystemRule'] ?? false),
    RootCondition: new FormGroup({
      Conditions: new FormArray(
        (overrides['conditions'] ?? []).map(
          (c: any) =>
            new FormGroup({
              Operator: new FormControl(c?.Operator ?? null),
              FieldID: new FormControl(c?.FieldID ?? 0),
              LogicalOperator: new FormControl(c?.LogicalOperator ?? 'And'),
              Conditions: new FormArray([]),
            })
        )
      ),
      LogicalOperator: new FormControl(overrides['LogicalOperator'] ?? 'And'),
    }),
    Actions: new FormArray([
      new FormGroup({
        Action: new FormControl(overrides['Action'] ?? RuleAction.Warning),
      }),
    ]),
  });
}

// ---------------------------------------------------------------------------
// Spec
// ---------------------------------------------------------------------------

describe('RuleBuilderComponent', () => {
  let component: RuleBuilderComponent;
  let fixture: ComponentFixture<RuleBuilderComponent>;
  let svc: jasmine.SpyObj<RulesTabService>;
  let toastService: jasmine.SpyObj<ToastNotificationService>;

  beforeEach(async () => {
    svc = jasmine.createSpyObj<RulesTabService>('RulesTabService', [
      'getConditionsBlockMessage',
      'buildConditionGroup',
      'buildGroupCondition',
      'buildRuleGroup',
      'buildResponseTypeMap',
      'getRowChangeBlockMessage',
      'hasInvalidGroupName',
      'expandGroupsWithProblems',
      'revealErrors',
    ]);

    svc.getConditionsBlockMessage.and.returnValue('');
    svc.buildConditionGroup.and.callFake(() => new FormGroup({
      Operator: new FormControl(null),
      FieldID: new FormControl(0),
      LogicalOperator: new FormControl('And'),
      Conditions: new FormArray([]),
    }));
    svc.buildGroupCondition.and.callFake(() => new FormGroup({
      Operator: new FormControl(RuleOperator.Group),
      FieldID: new FormControl(0),
      LogicalOperator: new FormControl('And'),
      GroupName: new FormControl('New Group Condition 1'),
      Conditions: new FormArray([]),
    }));
    svc.buildRuleGroup.and.callFake((r: any) => makeRuleGroup(r));
    svc.buildResponseTypeMap.and.returnValue(new Map());
    svc.getRowChangeBlockMessage.and.returnValue('');
    svc.hasInvalidGroupName.and.returnValue(false);

    toastService = jasmine.createSpyObj<ToastNotificationService>('ToastNotificationService', ['genericToast']);

    await TestBed.configureTestingModule({
      imports: [RuleBuilderComponent, ReactiveFormsModule],
      providers: [
        { provide: RulesTabService, useValue: svc },
        { provide: ToastNotificationService, useValue: toastService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(RuleBuilderComponent, {
        remove: { imports: [LogicContainerComponent] },
        add: { imports: [StubLogicContainerComponent] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(RuleBuilderComponent);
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

    it('should default rule to null', () => {
      expect(component.rule).toBeNull();
    });

    it('should default mode to empty', () => {
      expect(component.mode).toBe('empty');
    });

    it('should default readOnly to false', () => {
      expect(component.readOnly).toBeFalse();
    });

    it('should default readOnlyReason to empty string', () => {
      expect(component.readOnlyReason).toBe('');
    });

    it('should default criteria to empty array', () => {
      expect(component.criteria).toEqual([]);
    });

    it('should default blockMessage to empty string', () => {
      expect(component.blockMessage).toBe('');
    });
  });

  // =========================================================================
  // GETTERS
  // =========================================================================

  describe('ruleName getter', () => {
    it('should return the rule Name value', () => {
      component.rule = makeRuleGroup({ Name: 'My Rule' });
      expect(component.ruleName).toBe('My Rule');
    });

    it('should return "Untitled rule" when Name is empty', () => {
      component.rule = makeRuleGroup({ Name: '' });
      expect(component.ruleName).toBe('Untitled rule');
    });

    it('should return "Untitled rule" when rule is null', () => {
      component.rule = null;
      expect(component.ruleName).toBe('Untitled rule');
    });
  });

  describe('applyAlways getter', () => {
    it('should return true when ApplyAlways is true', () => {
      component.rule = makeRuleGroup({ ApplyAlways: true });
      expect(component.applyAlways).toBeTrue();
    });

    it('should return false when ApplyAlways is false', () => {
      component.rule = makeRuleGroup({ ApplyAlways: false });
      expect(component.applyAlways).toBeFalse();
    });

    it('should return false when rule is null', () => {
      component.rule = null;
      expect(component.applyAlways).toBeFalse();
    });
  });

  describe('showLogicBlock getter', () => {
    it('should hide the logic block in Edit while the rule has no conditions (only the add buttons show)', () => {
      component.mode = 'edit';
      component.rule = makeRuleGroup({ conditions: [] });
      expect(component.hasConditions).toBeFalse();
      expect(component.showLogicBlock).toBeFalse();
    });

    it('should show the logic block once a condition or grouping exists', () => {
      component.mode = 'edit';
      component.rule = makeRuleGroup({ conditions: [{ FieldID: 1 }] });
      expect(component.showLogicBlock).toBeTrue();
    });

    it('should show the logic block for an Apply Always rule (Then only, no condition pane)', () => {
      component.mode = 'edit';
      component.rule = makeRuleGroup({ conditions: [], ApplyAlways: true });
      expect(component.showLogicBlock).toBeTrue();
    });

    it('should show the logic block in View mode', () => {
      component.mode = 'view';
      component.rule = makeRuleGroup({ conditions: [] });
      expect(component.showLogicBlock).toBeTrue();
    });
  });

  describe('showConditionAdders getter', () => {
    it('should return true when mode=edit, not readOnly, rule exists, applyAlways=false', () => {
      component.mode = 'edit';
      component.readOnly = false;
      component.rule = makeRuleGroup({ ApplyAlways: false });
      expect(component.showConditionAdders).toBeTrue();
    });

    it('should return false when mode is view', () => {
      component.mode = 'view';
      component.readOnly = false;
      component.rule = makeRuleGroup();
      expect(component.showConditionAdders).toBeFalse();
    });

    it('should return false when mode is empty', () => {
      component.mode = 'empty';
      component.rule = makeRuleGroup();
      expect(component.showConditionAdders).toBeFalse();
    });

    it('should return false when readOnly is true', () => {
      component.mode = 'edit';
      component.readOnly = true;
      component.rule = makeRuleGroup();
      expect(component.showConditionAdders).toBeFalse();
    });

    it('should return false when rule is null', () => {
      component.mode = 'edit';
      component.readOnly = false;
      component.rule = null;
      expect(component.showConditionAdders).toBeFalse();
    });

    it('should return false when applyAlways is true', () => {
      component.mode = 'edit';
      component.readOnly = false;
      component.rule = makeRuleGroup({ ApplyAlways: true });
      expect(component.showConditionAdders).toBeFalse();
    });
  });

  describe('rootCondition (private getter)', () => {
    it('should return the RootCondition FormGroup', () => {
      component.rule = makeRuleGroup();
      expect(component['rootCondition']).toBeTruthy();
      expect(component['rootCondition'] instanceof FormGroup).toBeTrue();
    });

    it('should return null when rule is null', () => {
      component.rule = null;
      expect(component['rootCondition']).toBeNull();
    });
  });

  describe('rootConditions (private getter)', () => {
    it('should return the Conditions FormArray', () => {
      component.rule = makeRuleGroup({ conditions: [{ FieldID: 1 }] });
      expect(component['rootConditions']).toBeTruthy();
      expect(component['rootConditions']!.length).toBe(1);
    });

    it('should return null when rule is null', () => {
      component.rule = null;
      expect(component['rootConditions']).toBeNull();
    });
  });

  // =========================================================================
  // ngOnChanges
  // =========================================================================

  describe('ngOnChanges', () => {
    it('should take snapshot when mode changes to edit from non-edit', () => {
      component.rule = makeRuleGroup({ Name: 'Snap' });
      component.ngOnChanges({
        mode: new SimpleChange('view', 'edit', false),
      } as SimpleChanges);
      expect(component['snapshot']).not.toBeNull();
    });

    it('should not take snapshot when mode changes from edit to edit (no-op)', () => {
      component.rule = makeRuleGroup();
      component['snapshot'] = null;
      component.ngOnChanges({
        mode: new SimpleChange('edit', 'edit', false),
      } as SimpleChanges);
      expect(component['snapshot']).toBeNull();
    });

    it('should not take snapshot when mode changes from edit to view', () => {
      component.rule = makeRuleGroup();
      component['snapshot'] = 'old-snapshot';
      component.ngOnChanges({
        mode: new SimpleChange('edit', 'view', false),
      } as SimpleChanges);
      expect(component['snapshot']).toBe('old-snapshot');
    });

    it('should clear blockMessage when rule input changes', () => {
      component.blockMessage = 'some error';
      component.ngOnChanges({
        rule: new SimpleChange(null, makeRuleGroup(), false),
      } as SimpleChanges);
      expect(component.blockMessage).toBe('');
    });

    it('should not clear blockMessage when rule is not in changes', () => {
      component.blockMessage = 'some error';
      component.ngOnChanges({
        criteria: new SimpleChange([], [], false),
      } as SimpleChanges);
      expect(component.blockMessage).toBe('some error');
    });

    it('should take snapshot AND clear blockMessage when both change', () => {
      component.rule = makeRuleGroup();
      component.blockMessage = 'old';
      component.ngOnChanges({
        mode: new SimpleChange('view', 'edit', false),
        rule: new SimpleChange(null, component.rule, false),
      } as SimpleChanges);
      expect(component['snapshot']).not.toBeNull();
      expect(component.blockMessage).toBe('');
    });
  });

  // =========================================================================
  // enterEdit
  // =========================================================================

  describe('enterEdit', () => {
    it('should do nothing when readOnly is true', () => {
      component.readOnly = true;
      component.mode = 'view';
      const spy = spyOn(component.modeChange, 'emit');
      component.enterEdit();
      expect(component.mode).toBe('view');
      expect(spy).not.toHaveBeenCalled();
    });

    it('should take snapshot, clear blockMessage, and switch to edit', () => {
      component.readOnly = false;
      component.rule = makeRuleGroup({ Name: 'Test' });
      component.blockMessage = 'old error';
      const spy = spyOn(component.modeChange, 'emit');

      component.enterEdit();

      expect(component['snapshot']).not.toBeNull();
      expect(component.blockMessage).toBe('');
      expect(component.mode).toBe('edit');
      expect(spy).toHaveBeenCalledWith('edit');
    });
  });

  // =========================================================================
  // onLogicClick
  // =========================================================================

  describe('onLogicClick', () => {
    it('should enter edit mode when clicked in view mode and not read-only', () => {
      component.readOnly = false;
      component.mode = 'view';
      component.rule = makeRuleGroup({ Name: 'Test' });
      const spy = spyOn(component.modeChange, 'emit');

      component.onLogicClick();

      expect(component.mode).toBe('edit');
      expect(spy).toHaveBeenCalledWith('edit');
    });

    it('should do nothing when clicked in edit mode', () => {
      component.readOnly = false;
      component.mode = 'edit';
      component.rule = makeRuleGroup({ Name: 'Test' });
      const spy = spyOn(component.modeChange, 'emit');

      component.onLogicClick();

      expect(component.mode).toBe('edit');
      expect(spy).not.toHaveBeenCalled();
    });

    it('should do nothing when read-only', () => {
      component.readOnly = true;
      component.mode = 'view';
      component.rule = makeRuleGroup({ Name: 'Test' });
      const spy = spyOn(component.modeChange, 'emit');

      component.onLogicClick();

      expect(component.mode).toBe('view');
      expect(spy).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // onDone
  // =========================================================================

  describe('onDone', () => {
    it('should block when row-change gate returns a message', () => {
      component.rule = makeRuleGroup();
      component.mode = 'edit';
      // Use a *structural* message (no inline home), which is what the banner surfaces — a per-field
      // gate message would be stripped because it renders inline beside its own control.
      const gate = 'At least one Condition is required for Rule Rule A.';
      svc.getRowChangeBlockMessage.and.returnValue(gate);

      const doneSpy = spyOn(component.done, 'emit');
      component.onDone();

      expect(component.blockMessage).toBe(gate);
      expect(component.mode).toBe('edit');
      expect(doneSpy).not.toHaveBeenCalled();
    });

    // Rule Name / Apply Rule live in the grid, not the builder — an invalid Name blocks Done and emits
    // `blocked` (so the parent reveals the row's inline error) but leaves the builder banner empty rather
    // than duplicating the message.
    it('should block on an invalid (required) Name without a banner message, emitting blocked', () => {
      component.rule = makeRuleGroup({ Name: '', nameRequired: true });
      component.mode = 'edit';
      svc.getRowChangeBlockMessage.and.returnValue('');

      const blockedSpy = spyOn(component.blocked, 'emit');
      const doneSpy = spyOn(component.done, 'emit');
      component.onDone();

      expect(component.blockMessage).toBe('');
      expect(component.mode).toBe('edit');
      expect(blockedSpy).toHaveBeenCalled();
      expect(doneSpy).not.toHaveBeenCalled();
    });

    it('should block on an invalid group name without a banner message, emitting blocked', () => {
      component.rule = makeRuleGroup();
      component.mode = 'edit';
      svc.getRowChangeBlockMessage.and.returnValue('');
      svc.hasInvalidGroupName.and.returnValue(true);

      const blockedSpy = spyOn(component.blocked, 'emit');
      const doneSpy = spyOn(component.done, 'emit');
      component.onDone();

      expect(component.blockMessage).toBe('');
      expect(component.mode).toBe('edit');
      expect(blockedSpy).toHaveBeenCalled();
      expect(doneSpy).not.toHaveBeenCalled();
    });

    it('should re-expand problem groups and repaint the nodes when Done is blocked', () => {
      component.rule = makeRuleGroup();
      component.mode = 'edit';
      svc.getRowChangeBlockMessage.and.returnValue('Field name is mandatory.');

      component.onDone();

      expect(svc.expandGroupsWithProblems).toHaveBeenCalledWith(component.rule.get('RootCondition'));
      expect(svc.revealErrors).toHaveBeenCalled();
    });

    it('should block on a duplicate Name without a banner message, emitting blocked', () => {
      const rule = makeRuleGroup({ Name: 'Dup' });
      rule.get('Name')!.setErrors({ duplicate: true });
      component.rule = rule;
      component.mode = 'edit';
      svc.getRowChangeBlockMessage.and.returnValue('');

      const blockedSpy = spyOn(component.blocked, 'emit');
      component.onDone();

      expect(component.blockMessage).toBe('');
      expect(component.mode).toBe('edit');
      expect(blockedSpy).toHaveBeenCalled();
    });

    it('should block on an invalid EventType (Apply Rule) without a banner message, emitting blocked', () => {
      const rule = makeRuleGroup({ EventType: '', eventRequired: true });
      component.rule = rule;
      component.mode = 'edit';
      svc.getRowChangeBlockMessage.and.returnValue('');

      const blockedSpy = spyOn(component.blocked, 'emit');
      component.onDone();

      expect(component.blockMessage).toBe('');
      expect(component.mode).toBe('edit');
      expect(blockedSpy).toHaveBeenCalled();
    });

    // The Set Value mandatory-value message has its own inline home beside the Value control, so it is
    // stripped from the builder banner even though the gate still blocks Done.
    it('should suppress the Set Value value-mandatory gate message from the banner', () => {
      component.rule = makeRuleGroup();
      component.mode = 'edit';
      svc.getRowChangeBlockMessage.and.returnValue(
        'An Action value is mandatory for Focus Field Disposition.'
      );

      const blockedSpy = spyOn(component.blocked, 'emit');
      const doneSpy = spyOn(component.done, 'emit');
      component.onDone();

      expect(component.blockMessage).toBe('');
      expect(component.mode).toBe('edit');
      expect(blockedSpy).toHaveBeenCalled();
      expect(doneSpy).not.toHaveBeenCalled();
    });

    it('should mark rule touched and call scrollFirstProblemIntoView when blocked', fakeAsync(() => {
      component.rule = makeRuleGroup();
      component.mode = 'edit';
      svc.getRowChangeBlockMessage.and.returnValue('blocked');

      const touchSpy = spyOn(component.rule!, 'markAllAsTouched');
      component.onDone();
      tick(10);

      expect(touchSpy).toHaveBeenCalled();
    }));

    it('should emit blocked whenever Done is blocked', () => {
      component.rule = makeRuleGroup();
      component.mode = 'edit';
      svc.getRowChangeBlockMessage.and.returnValue('blocked');

      const blockedSpy = spyOn(component.blocked, 'emit');
      component.onDone();

      expect(blockedSpy).toHaveBeenCalled();
    });

    it('should switch to view, emit done, and clear snapshot on success', () => {
      component.rule = makeRuleGroup();
      component.mode = 'edit';
      component['snapshot'] = { Name: 'old' };
      svc.getRowChangeBlockMessage.and.returnValue('');

      const modeSpy = spyOn(component.modeChange, 'emit');
      const doneSpy = spyOn(component.done, 'emit');
      const blockedSpy = spyOn(component.blocked, 'emit');
      component.onDone();

      expect(component['snapshot']).toBeNull();
      expect(component.mode).toBe('view');
      expect(modeSpy).toHaveBeenCalledWith('view');
      expect(doneSpy).toHaveBeenCalled();
      expect(blockedSpy).not.toHaveBeenCalled();
    });

    it('should prioritize row-change gate over Name validation for the banner', () => {
      const rule = makeRuleGroup({ Name: '', nameRequired: true });
      component.rule = rule;
      // A structural gate message (Name is empty, so ruleName is blank) still wins the banner even though
      // the Name is also invalid — the row-change gate is evaluated first and its structural message is
      // what the banner shows, rather than being left blank by the invalid-Name branch.
      const gate = 'At least one Condition is required for Rule .';
      svc.getRowChangeBlockMessage.and.returnValue(gate);

      component.onDone();

      expect(component.blockMessage).toBe(gate);
    });

    it('should render the block message inline so the user sees why Done was blocked', () => {
      component.rule = makeRuleGroup();
      component.mode = 'edit';
      svc.getRowChangeBlockMessage.and.returnValue('At least one Condition is required for Rule Rule A.');

      component.onDone();
      fixture.detectChanges();

      const alert = fixture.nativeElement.querySelector('.cm-fd-builder-error');
      expect(alert).toBeTruthy();
      expect(alert.textContent).toContain('At least one Condition is required');
    });

    it('should not render a block message banner when there is none', () => {
      component.rule = makeRuleGroup();
      component.mode = 'edit';
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('.cm-fd-builder-error')).toBeNull();
    });
  });

  // =========================================================================
  // onCancel
  // =========================================================================

  describe('onCancel', () => {
    it('should restore snapshot when snapshot and rule exist', () => {
      const rule = makeRuleGroup({ Name: 'Original' });
      component.rule = rule;
      component['snapshot'] = { Name: 'Snap', EventType: 'On Save', Active: false, ApplyAlways: false, SystemRule: false };
      svc.buildRuleGroup.and.callFake((r: any) => makeRuleGroup(r));

      component.onCancel();

      expect(rule.get('Name')!.value).toBe('Snap');
    });

    it('should not restore when snapshot is null', () => {
      const rule = makeRuleGroup({ Name: 'Original' });
      component.rule = rule;
      component['snapshot'] = null;

      component.onCancel();

      expect(rule.get('Name')!.value).toBe('Original');
    });

    it('should not restore when rule is null', () => {
      component.rule = null;
      component['snapshot'] = { Name: 'Snap' };
      expect(() => component.onCancel()).not.toThrow();
    });

    it('should clear blockMessage and switch to view', () => {
      component.rule = makeRuleGroup();
      component.blockMessage = 'error';
      component.mode = 'edit';

      const modeSpy = spyOn(component.modeChange, 'emit');
      const cancelSpy = spyOn(component.cancelled, 'emit');
      component.onCancel();

      expect(component.blockMessage).toBe('');
      expect(component.mode).toBe('view');
      expect(modeSpy).toHaveBeenCalledWith('view');
      expect(cancelSpy).toHaveBeenCalled();
    });
  });

  // =========================================================================
  // onAddCondition
  // =========================================================================

  describe('clearing the "At least one Condition" banner on add', () => {
    beforeEach(() => {
      component.readOnly = false;
      component.rule = makeRuleGroup({ Name: 'R1', conditions: [] });
      spyOn<any>(component, 'conditionsBlocked').and.returnValue(false);
    });

    it('should clear it when a condition is added', () => {
      (component as any).blockMessage = RuleMessages.atLeastOneCondition('R1');
      component.onAddCondition();
      expect((component as any).blockMessage).toBe('');
    });

    it('should clear it when a grouping is added', () => {
      (component as any).blockMessage = RuleMessages.atLeastOneCondition('R1');
      component.onAddGrouping();
      expect((component as any).blockMessage).toBe('');
    });

    it('should still clear it after the rule was renamed since Done set it', () => {
      (component as any).blockMessage = RuleMessages.atLeastOneCondition('R1');
      component.rule!.get('Name')!.setValue('Renamed');
      component.onAddCondition();
      expect((component as any).blockMessage).toBe('');
    });

    it('should keep the empty-grouping banner message', () => {
      (component as any).blockMessage = RuleMessages.condFieldMandatoryDelete;
      component.onAddCondition();
      expect((component as any).blockMessage).toBe(RuleMessages.condFieldMandatoryDelete);
    });
  });

  describe('onAddCondition', () => {
    it('should do nothing when readOnly is true', () => {
      component.readOnly = true;
      component.rule = makeRuleGroup();
      const spy = spyOn(component.treeChanged, 'emit');
      component.onAddCondition();
      expect(spy).not.toHaveBeenCalled();
    });

    it('should do nothing when conditions are blocked', () => {
      component.readOnly = false;
      component.rule = makeRuleGroup();
      spyOn<any>(component, 'conditionsBlocked').and.returnValue(true);

      const spy = spyOn(component.treeChanged, 'emit');
      component.onAddCondition();
      expect(spy).not.toHaveBeenCalled();
    });

    it('should push a new condition group and emit treeChanged', () => {
      component.readOnly = false;
      component.rule = makeRuleGroup();
      svc.getConditionsBlockMessage.and.returnValue('');

      const spy = spyOn(component.treeChanged, 'emit');
      const condsBefore = (component.rule.get('RootCondition.Conditions') as FormArray).length;
      component.onAddCondition();

      expect((component.rule.get('RootCondition.Conditions') as FormArray).length).toBe(condsBefore + 1);
      expect(spy).toHaveBeenCalled();
    });

    it('should do nothing when rule is null (conditionsBlocked returns false)', () => {
      component.readOnly = false;
      component.rule = null;
      expect(() => component.onAddCondition()).not.toThrow();
    });
  });

  // =========================================================================
  // onAddGrouping
  // =========================================================================

  describe('onAddGrouping', () => {
    it('should do nothing when readOnly is true', () => {
      component.readOnly = true;
      component.rule = makeRuleGroup();
      const spy = spyOn(component.treeChanged, 'emit');
      component.onAddGrouping();
      expect(spy).not.toHaveBeenCalled();
    });

    it('should do nothing when conditions are blocked', () => {
      component.readOnly = false;
      component.rule = makeRuleGroup();
      spyOn<any>(component, 'conditionsBlocked').and.returnValue(true);

      component.onAddGrouping();
      expect(svc.buildGroupCondition).not.toHaveBeenCalled();
    });

    it('should return early when rootConditions is null (rule is null)', () => {
      component.readOnly = false;
      component.rule = null;
      expect(() => component.onAddGrouping()).not.toThrow();
    });

    it('should push a new group with a seeded empty condition and emit treeChanged', () => {
      component.readOnly = false;
      component.rule = makeRuleGroup();
      svc.getConditionsBlockMessage.and.returnValue('');

      const spy = spyOn(component.treeChanged, 'emit');
      component.onAddGrouping();

      const conditions = component.rule.get('RootCondition.Conditions') as FormArray;
      expect(conditions.length).toBe(1);
      expect(svc.buildGroupCondition).toHaveBeenCalled();
      expect(spy).toHaveBeenCalled();
    });

    it('should pass undefined logicalOperator when rootCondition LogicalOperator is empty', () => {
      const rule = makeRuleGroup({ conditions: [], LogicalOperator: '' });
      component.rule = rule;
      component.readOnly = false;
      svc.getConditionsBlockMessage.and.returnValue('');

      component.onAddGrouping();

      expect(svc.buildGroupCondition).toHaveBeenCalledWith(0, undefined);
    });

    it('should count existing groups when determining the group name', () => {
      const existingGroup = new FormGroup({
        Operator: new FormControl(RuleOperator.Group),
        FieldID: new FormControl(0),
        LogicalOperator: new FormControl('And'),
        Conditions: new FormArray([]),
      });
      const rule = makeRuleGroup({ conditions: [] });
      (rule.get('RootCondition.Conditions') as FormArray).push(existingGroup);
      component.rule = rule;
      component.readOnly = false;
      svc.getConditionsBlockMessage.and.returnValue('');

      component.onAddGrouping();

      expect(svc.buildGroupCondition).toHaveBeenCalledWith(1, 'And');
    });
  });

  // =========================================================================
  // conditionsBlocked (private)
  // =========================================================================

  describe('conditionsBlocked (private)', () => {
    it('should return false when rule is null', () => {
      component.rule = null;
      expect(component['conditionsBlocked']()).toBeFalse();
    });

    it('should return false when no blocking message', () => {
      component.rule = makeRuleGroup();
      svc.getConditionsBlockMessage.and.returnValue('');
      expect(component['conditionsBlocked']()).toBeFalse();
    });

    it('should return true and mark touched when blocking message exists', () => {
      component.readOnly = false;
      component.rule = makeRuleGroup();
      const touchSpy = spyOn(component.rule!, 'markAllAsTouched');
      svc.getConditionsBlockMessage.and.returnValue('field mandatory');

      let result: boolean;
      try {
        result = component['conditionsBlocked']();
      } catch {
        result = true;
      }
      expect(result).toBeTrue();
      expect(touchSpy).toHaveBeenCalled();
      expect(svc.getConditionsBlockMessage).toHaveBeenCalledWith(component.rule);
    });

    it('should toast, scroll and focus on the next tick when blocked', fakeAsync(() => {
      component.readOnly = false;
      component.rule = makeRuleGroup();
      svc.getConditionsBlockMessage.and.returnValue('field mandatory');
      const scrollSpy = spyOn<any>(component, 'scrollFirstProblemIntoView');
      const focusSpy = spyOn<any>(component, 'focusFirstErrorInBuilder');

      component['conditionsBlocked']();

      expect(toastService.genericToast).not.toHaveBeenCalled();
      expect(scrollSpy).not.toHaveBeenCalled();

      tick();

      expect(toastService.genericToast).toHaveBeenCalledWith(jasmine.any(String), 'A problem was found', 'error');
      expect(scrollSpy).toHaveBeenCalled();
      expect(focusSpy).toHaveBeenCalled();
    }));
  });

  // =========================================================================
  // focusFirstErrorInBuilder (private)
  // =========================================================================

  describe('focusFirstErrorInBuilder (private)', () => {
    it('should not throw when builder element does not exist', fakeAsync(() => {
      spyOn(document, 'querySelector').and.returnValue(null);
      expect(() => {
        component['focusFirstErrorInBuilder']();
        tick(200);
      }).not.toThrow();
    }));

    it('should focus the first invalid input when found', fakeAsync(() => {
      const mockInput = { focus: jasmine.createSpy('focus') } as any;
      const mockBuilder = {
        querySelector: jasmine.createSpy('querySelector').and.returnValue(mockInput),
      } as any;
      spyOn(document, 'querySelector').and.returnValue(mockBuilder);

      component['focusFirstErrorInBuilder']();
      tick(200);

      expect(mockInput.focus).toHaveBeenCalled();
    }));

    it('should not throw when no invalid input is found inside builder', fakeAsync(() => {
      const mockBuilder = {
        querySelector: jasmine.createSpy('querySelector').and.returnValue(null),
      } as any;
      spyOn(document, 'querySelector').and.returnValue(mockBuilder);

      expect(() => {
        component['focusFirstErrorInBuilder']();
        tick(200);
      }).not.toThrow();
    }));
  });

  // =========================================================================
  // scrollFirstProblemIntoView (private)
  // =========================================================================

  describe('scrollFirstProblemIntoView (private)', () => {
    it('should target cm-fd-then-section when blockMessage contains "action"', fakeAsync(() => {
      component.blockMessage = 'An Action is mandatory';
      const mockSection = {
        querySelector: jasmine.createSpy('querySelector').and.returnValue(null),
        scrollIntoView: jasmine.createSpy('scrollIntoView'),
      };
      spyOn(document, 'getElementById').and.returnValue(mockSection as any);

      component['scrollFirstProblemIntoView']();
      tick(200);

      expect(document.getElementById).toHaveBeenCalledWith('cm-fd-then-section');
    }));

    it('should target cm-fd-if-section when blockMessage does not contain "action"', fakeAsync(() => {
      component.blockMessage = 'A Field is mandatory';
      const mockSection = {
        querySelector: jasmine.createSpy('querySelector').and.returnValue(null),
        scrollIntoView: jasmine.createSpy('scrollIntoView'),
      };
      spyOn(document, 'getElementById').and.returnValue(mockSection as any);

      component['scrollFirstProblemIntoView']();
      tick(200);

      expect(document.getElementById).toHaveBeenCalledWith('cm-fd-if-section');
    }));

    it('should scroll to and focus the invalid element when found inside section', fakeAsync(() => {
      component.blockMessage = 'A Field is mandatory';
      const mockInvalid = {
        scrollIntoView: jasmine.createSpy('scrollIntoView'),
        focus: jasmine.createSpy('focus'),
      };
      const mockSection = {
        querySelector: jasmine.createSpy('querySelector').and.returnValue(mockInvalid),
        scrollIntoView: jasmine.createSpy('scrollIntoView'),
      };
      spyOn(document, 'getElementById').and.returnValue(mockSection as any);

      component['scrollFirstProblemIntoView']();
      tick(200);

      expect(mockInvalid.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' });
      expect(mockInvalid.focus).toHaveBeenCalled();
      expect(mockSection.scrollIntoView).not.toHaveBeenCalled();
    }));

    it('should fall back to section scroll when no invalid element found', fakeAsync(() => {
      component.blockMessage = 'A Field is mandatory';
      const mockSection = {
        querySelector: jasmine.createSpy('querySelector').and.returnValue(null),
        scrollIntoView: jasmine.createSpy('scrollIntoView'),
      };
      spyOn(document, 'getElementById').and.returnValue(mockSection as any);

      component['scrollFirstProblemIntoView']();
      tick(200);

      expect(mockSection.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' });
    }));

    describe('against real DOM (first problem in tree order)', () => {
      let host: HTMLElement;

      const mount = (ifHtml: string, thenHtml = ''): void => {
        host = document.createElement('div');
        host.innerHTML =
          `<div id="cm-fd-if-section">${ifHtml}</div>` + `<div id="cm-fd-then-section">${thenHtml}</div>`;
        document.body.appendChild(host);
      };
      afterEach(() => host?.remove());

      const run = (gate = ''): void => {
        component['scrollFirstProblemIntoView'](gate);
        tick(200);
      };

      it('should target an invalid field nested inside a group condition', fakeAsync(() => {
        mount(
          `<div class="leaf"><input id="ok" class="form-icon-field" /></div>
           <div class="cm-fd-group-card"><div class="leaf">
             <input id="nested" class="form-icon-field-invalid" /><span class="hasTexError">Required</span>
           </div></div>`
        );
        const nested = document.getElementById('nested')!;
        const scrollSpy = spyOn(nested, 'scrollIntoView');
        run();
        expect(scrollSpy).toHaveBeenCalled();
        expect(document.activeElement).toBe(nested);
      }));

      it('should pick the first invalid field when several are invalid, conditions before actions', fakeAsync(() => {
        mount(
          `<input id="first" class="form-icon-field-invalid" />
           <div class="cm-fd-group-card"><input id="second" class="form-icon-field-invalid" /></div>`,
          `<input id="action" class="form-icon-field-invalid" />`
        );
        const first = document.getElementById('first')!;
        const firstSpy = spyOn(first, 'scrollIntoView');
        const secondSpy = spyOn(document.getElementById('second')!, 'scrollIntoView');
        const actionSpy = spyOn(document.getElementById('action')!, 'scrollIntoView');
        run('An Action is mandatory');
        expect(firstSpy).toHaveBeenCalled();
        expect(secondSpy).not.toHaveBeenCalled();
        expect(actionSpy).not.toHaveBeenCalled();
      }));

      it('should target a Condition dropdown (sympl-dropdown host, not an input)', fakeAsync(() => {
        mount(`<div><sympl-dropdown id="op" class="cm-fd-dropdown form-icon-field-invalid"></sympl-dropdown>
               <span class="hasTexError">Required</span></div>`);
        const op = document.getElementById('op')!;
        const spy = spyOn(op, 'scrollIntoView');
        run();
        expect(spy).toHaveBeenCalled();
      }));

      it('should resolve a bare error message to the field in its container', fakeAsync(() => {
        mount(`<div><input id="field" /><span class="hasTexError">Required</span></div>`);
        const field = document.getElementById('field')!;
        const spy = spyOn(field, 'scrollIntoView');
        run();
        expect(spy).toHaveBeenCalled();
      }));

      it('should fall back to the Then section header for an action gate with nothing marked', fakeAsync(() => {
        mount('<input class="form-icon-field" />', '<input class="form-icon-field" />');
        const thenSpy = spyOn(document.getElementById('cm-fd-then-section')!, 'scrollIntoView');
        run('An Action is mandatory');
        expect(thenSpy).toHaveBeenCalled();
      }));
    });

    it('should not throw when section element is not found', fakeAsync(() => {
      component.blockMessage = 'error';
      spyOn(document, 'getElementById').and.returnValue(null);
      expect(() => {
        component['scrollFirstProblemIntoView']();
        tick(200);
      }).not.toThrow();
    }));
  });

  // =========================================================================
  // takeSnapshot / restoreSnapshot (private)
  // =========================================================================

  describe('takeSnapshot (private)', () => {
    it('should deep-clone the rule raw value', () => {
      component.rule = makeRuleGroup({ Name: 'Snap' });
      component['takeSnapshot']();
      const snap = component['snapshot'] as any;
      expect(snap).not.toBeNull();
      expect(snap.Name).toBe('Snap');
    });

    it('should set snapshot to null when rule is null', () => {
      component.rule = null;
      component['takeSnapshot']();
      expect(component['snapshot']).toBeNull();
    });
  });

  describe('restoreSnapshot (private)', () => {
    it('should rebuild RootCondition and Actions from the snapshot', () => {
      const rule = makeRuleGroup({ Name: 'Before' });
      component.rule = rule;
      component['snapshot'] = {
        Name: 'After',
        EventType: 'On Save',
        Active: false,
        ApplyAlways: true,
        SystemRule: true,
      };

      component['restoreSnapshot']();

      expect(rule.get('Name')!.value).toBe('After');
      expect(rule.get('EventType')!.value).toBe('On Save');
      expect(rule.get('Active')!.value).toBeFalse();
      expect(rule.get('ApplyAlways')!.value).toBeTrue();
      expect(rule.get('SystemRule')!.value).toBeTrue();
      expect(component['snapshot']).toBeNull();
    });

    it('should call buildRuleGroup to rebuild the sub-trees', () => {
      component.rule = makeRuleGroup();
      component['snapshot'] = { Name: 'X' };
      component['restoreSnapshot']();
      expect(svc.buildRuleGroup).toHaveBeenCalled();
    });
  });

  // =========================================================================
  // bannerMessageFor (private)
  // =========================================================================

  describe('bannerMessageFor (private)', () => {
    it('should return empty string for a Set Value value-mandatory message (has an inline home)', () => {
      const result = component['bannerMessageFor']('An Action value is mandatory for Focus Field Disposition.', 'Rule A');
      expect(result).toBe('');
    });

    it('should return empty string for a per-field condition message (has an inline home)', () => {
      expect(component['bannerMessageFor']('A Field entry is mandatory for a Condition.', 'Rule A')).toBe('');
    });

    it('should pass through the "at least one condition" structural message', () => {
      const msg = 'At least one Condition is required for Rule Rule A.';
      expect(component['bannerMessageFor'](msg, 'Rule A')).toBe(msg);
    });

    it('should pass through the empty-grouping structural message', () => {
      const msg =
        'A Field entry is mandatory for a Condition.  If you want to delete it use the Delete Condition button.';
      expect(component['bannerMessageFor'](msg, 'Rule A')).toBe(msg);
    });

    it('should return empty string when gateMessage is empty', () => {
      expect(component['bannerMessageFor']('', 'Rule A')).toBe('');
    });
  });

  // =========================================================================
  // showGateBanner — the parent's Save / Add / Copy block surfaces Done's banner
  // =========================================================================

  describe('showGateBanner', () => {
    it('should show the "At least one Condition" banner for an empty rule, as Done does', () => {
      component.rule = makeRuleGroup();
      component.criteria = [{ FieldID: 1 } as any];
      const responseTypes = new Map<number, string>([[1, 'TEXT']]);
      svc.buildResponseTypeMap.and.returnValue(responseTypes);
      const gate = RuleMessages.atLeastOneCondition('Rule A');
      svc.getRowChangeBlockMessage.and.returnValue(gate);

      component.showGateBanner();

      expect(svc.buildResponseTypeMap).toHaveBeenCalledWith(component.criteria);
      expect(svc.getRowChangeBlockMessage).toHaveBeenCalledWith(component.rule, responseTypes);
      expect(component.blockMessage).toBe(gate);
    });

    it('should show the empty-grouping banner', () => {
      component.rule = makeRuleGroup();
      svc.getRowChangeBlockMessage.and.returnValue(RuleMessages.condFieldMandatoryDelete);

      component.showGateBanner();

      expect(component.blockMessage).toBe(RuleMessages.condFieldMandatoryDelete);
    });

    it('should leave the banner empty for a per-field message that renders inline', () => {
      component.rule = makeRuleGroup();
      component.blockMessage = 'stale';
      svc.getRowChangeBlockMessage.and.returnValue('A Field entry is mandatory for a Condition.');

      component.showGateBanner();

      expect(component.blockMessage).toBe('');
    });

    it('should clear the banner when the gate passes', () => {
      component.rule = makeRuleGroup();
      component.blockMessage = RuleMessages.atLeastOneCondition('Rule A');
      svc.getRowChangeBlockMessage.and.returnValue('');

      component.showGateBanner();

      expect(component.blockMessage).toBe('');
    });

    it('should embed an empty name when the rule has no Name', () => {
      component.rule = makeRuleGroup({ Name: '' });
      const gate = RuleMessages.atLeastOneCondition('');
      svc.getRowChangeBlockMessage.and.returnValue(gate);

      component.showGateBanner();

      expect(component.blockMessage).toBe(gate);
    });

    it('should not change mode or emit done/blocked', () => {
      component.rule = makeRuleGroup();
      component.mode = 'edit';
      svc.getRowChangeBlockMessage.and.returnValue(RuleMessages.atLeastOneCondition('Rule A'));
      const doneSpy = spyOn(component.done, 'emit');
      const blockedSpy = spyOn(component.blocked, 'emit');

      component.showGateBanner();

      expect(component.mode).toBe('edit');
      expect(doneSpy).not.toHaveBeenCalled();
      expect(blockedSpy).not.toHaveBeenCalled();
    });

    it('should render the banner in edit mode', () => {
      component.rule = makeRuleGroup();
      component.mode = 'edit';
      fixture.detectChanges();
      svc.getRowChangeBlockMessage.and.returnValue(RuleMessages.atLeastOneCondition('Rule A'));

      component.showGateBanner();
      fixture.detectChanges();

      const alert: HTMLElement = fixture.nativeElement.querySelector('.cm-fd-builder-error');
      expect(alert?.textContent).toContain('At least one Condition is required for Rule Rule A.');
    });
  });

  // =========================================================================
  // onDone edge: rule is null
  // =========================================================================

  describe('onDone when rule is null', () => {
    it('should succeed (no gate message, no invalid controls) and emit done', () => {
      component.rule = null;
      svc.getRowChangeBlockMessage.and.returnValue('');

      const doneSpy = spyOn(component.done, 'emit');
      component.onDone();

      expect(doneSpy).toHaveBeenCalled();
      expect(component.mode).toBe('view');
    });
  });

  // =========================================================================
  // onAddCondition / onAddGrouping — marks dirty
  // =========================================================================

  describe('onAddCondition marks rootCondition dirty', () => {
    it('should mark rootCondition as dirty after pushing a condition', () => {
      component.readOnly = false;
      component.rule = makeRuleGroup();
      svc.getConditionsBlockMessage.and.returnValue('');
      const dirtySpy = spyOn(component.rule.get('RootCondition')!, 'markAsDirty');

      component.onAddCondition();

      expect(dirtySpy).toHaveBeenCalled();
    });
  });

  describe('onAddGrouping marks rootCondition dirty', () => {
    it('should mark rootCondition as dirty after pushing a group', () => {
      component.readOnly = false;
      component.rule = makeRuleGroup();
      svc.getConditionsBlockMessage.and.returnValue('');
      const dirtySpy = spyOn(component.rule.get('RootCondition')!, 'markAsDirty');

      component.onAddGrouping();

      expect(dirtySpy).toHaveBeenCalled();
    });
  });

  // =========================================================================
  // TEMPLATE RENDERING
  // =========================================================================

  describe('TEMPLATE RENDERING', () => {
    it('should show empty-state prompt when mode is empty', () => {
      component.mode = 'empty';
      component.rule = null;
      fixture.detectChanges();

      const empty = fixture.nativeElement.querySelector('.cm-fd-empty');
      expect(empty).toBeTruthy();
      expect(empty.textContent).toContain('Select a rule');
    });

    it('should show empty-state prompt when rule is null even in view mode', () => {
      component.mode = 'view';
      component.rule = null;
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('.cm-fd-empty')).toBeTruthy();
    });

    it('should show the rule name in the header when rule exists', () => {
      component.mode = 'view';
      component.rule = makeRuleGroup({ Name: 'My Rule' });
      fixture.detectChanges();

      const title = fixture.nativeElement.querySelector('.cm-fd-builder-title');
      expect(title.textContent).toContain('My Rule');
    });

    it('should show lock icon when readOnly with a reason', () => {
      component.mode = 'view';
      component.rule = makeRuleGroup();
      component.readOnly = true;
      component.readOnlyReason = 'Inquiry mode';
      fixture.detectChanges();

      const lock = fixture.nativeElement.querySelector('.cm-fd-lock');
      expect(lock).toBeTruthy();
    });

    it('should not show lock icon when not readOnly', () => {
      component.mode = 'view';
      component.rule = makeRuleGroup();
      component.readOnly = false;
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('.cm-fd-lock')).toBeNull();
    });

    it('should show Edit button in view mode when not readOnly', () => {
      component.mode = 'view';
      component.rule = makeRuleGroup();
      component.readOnly = false;
      fixture.detectChanges();

      const editBtn = fixture.nativeElement.querySelector(`[data-testid="${component.testIds.editBtn}"]`);
      expect(editBtn).toBeTruthy();
    });

    it('should not show Edit button when readOnly', () => {
      component.mode = 'view';
      component.rule = makeRuleGroup();
      component.readOnly = true;
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector(`[data-testid="${component.testIds.editBtn}"]`)).toBeNull();
    });

    it('should show Cancel and Done buttons in edit mode', () => {
      component.mode = 'edit';
      component.rule = makeRuleGroup();
      component.readOnly = false;
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector(`[data-testid="${component.testIds.cancelBtn}"]`)).toBeTruthy();
      expect(fixture.nativeElement.querySelector(`[data-testid="${component.testIds.doneBtn}"]`)).toBeTruthy();
    });

    it('should not show Cancel/Done buttons when readOnly in edit mode', () => {
      component.mode = 'edit';
      component.rule = makeRuleGroup();
      component.readOnly = true;
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector(`[data-testid="${component.testIds.cancelBtn}"]`)).toBeNull();
      expect(fixture.nativeElement.querySelector(`[data-testid="${component.testIds.doneBtn}"]`)).toBeNull();
    });

    it('should show Add grouping and Add condition buttons when showConditionAdders is true', () => {
      component.mode = 'edit';
      component.rule = makeRuleGroup({ ApplyAlways: false });
      component.readOnly = false;
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector(`[data-testid="${component.testIds.addGroupingBtn}"]`)).toBeTruthy();
      expect(fixture.nativeElement.querySelector(`[data-testid="${component.testIds.addConditionBtn}"]`)).toBeTruthy();
    });

    it('should hide Add buttons when applyAlways is true', () => {
      component.mode = 'edit';
      component.rule = makeRuleGroup({ ApplyAlways: true });
      component.readOnly = false;
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector(`[data-testid="${component.testIds.addGroupingBtn}"]`)).toBeNull();
      expect(fixture.nativeElement.querySelector(`[data-testid="${component.testIds.addConditionBtn}"]`)).toBeNull();
    });

    it('should add clickable class to logic container in view mode when not readOnly', () => {
      component.mode = 'view';
      component.rule = makeRuleGroup();
      component.readOnly = false;
      fixture.detectChanges();

      const container = fixture.nativeElement.querySelector('.cm-fd-logic-container');
      expect(container.classList).toContain('cm-fd-logic-container--clickable');
    });

    it('should centre the add buttons under the start message while the rule has no conditions', () => {
      component.mode = 'edit';
      component.readOnly = false;
      component.rule = makeRuleGroup({ conditions: [] });
      fixture.detectChanges();

      const start = fixture.nativeElement.querySelector('.cm-fd-start');
      expect(start).toBeTruthy();
      expect(start.textContent).toContain('Start building your rule.');
      expect(start.querySelector('[data-testid="' + component.testIds['addGroupingBtn'] + '"]')).toBeTruthy();
      expect(start.querySelector('[data-testid="' + component.testIds['addConditionBtn'] + '"]')).toBeTruthy();
      expect(fixture.nativeElement.querySelector('.cm-fd-builder-adders')).toBeNull();
    });

    it('should move the add buttons to the top-right bar once a condition exists', () => {
      component.mode = 'edit';
      component.readOnly = false;
      component.rule = makeRuleGroup({ conditions: [{ FieldID: 1 }] });
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('.cm-fd-start')).toBeNull();
      expect(fixture.nativeElement.querySelector('.cm-fd-builder-adders')).toBeTruthy();
    });

    it('should not add clickable class in edit mode', () => {
      component.mode = 'edit';
      // A condition so the logic block renders in Edit (an empty rule shows only the add buttons).
      component.rule = makeRuleGroup({ conditions: [{ FieldID: 1 }] });
      component.readOnly = false;
      fixture.detectChanges();

      const container = fixture.nativeElement.querySelector('.cm-fd-logic-container');
      expect(container.classList).not.toContain('cm-fd-logic-container--clickable');
    });

    it('should not add clickable class when readOnly in view mode', () => {
      component.mode = 'view';
      component.rule = makeRuleGroup();
      component.readOnly = true;
      fixture.detectChanges();

      const container = fixture.nativeElement.querySelector('.cm-fd-logic-container');
      expect(container.classList).not.toContain('cm-fd-logic-container--clickable');
    });
  });

  // =========================================================================
  // Output emitters
  // =========================================================================

  describe('output emitters', () => {
    it('enterEdit should emit modeChange with "edit"', () => {
      component.readOnly = false;
      component.rule = makeRuleGroup();
      const spy = spyOn(component.modeChange, 'emit');
      component.enterEdit();
      expect(spy).toHaveBeenCalledWith('edit');
    });

    it('onCancel should emit modeChange with "view" and cancelled', () => {
      component.rule = makeRuleGroup();
      const modeSpy = spyOn(component.modeChange, 'emit');
      const cancelSpy = spyOn(component.cancelled, 'emit');
      component.onCancel();
      expect(modeSpy).toHaveBeenCalledWith('view');
      expect(cancelSpy).toHaveBeenCalled();
    });

    it('onDone should emit modeChange with "view" and done on success', () => {
      component.rule = makeRuleGroup();
      svc.getRowChangeBlockMessage.and.returnValue('');
      const modeSpy = spyOn(component.modeChange, 'emit');
      const doneSpy = spyOn(component.done, 'emit');
      component.onDone();
      expect(modeSpy).toHaveBeenCalledWith('view');
      expect(doneSpy).toHaveBeenCalled();
    });

    it('onAddCondition should emit treeChanged', () => {
      component.readOnly = false;
      component.rule = makeRuleGroup();
      svc.getConditionsBlockMessage.and.returnValue('');
      const spy = spyOn(component.treeChanged, 'emit');
      component.onAddCondition();
      expect(spy).toHaveBeenCalled();
    });

    it('onAddGrouping should emit treeChanged', () => {
      component.readOnly = false;
      component.rule = makeRuleGroup();
      svc.getConditionsBlockMessage.and.returnValue('');
      const spy = spyOn(component.treeChanged, 'emit');
      component.onAddGrouping();
      expect(spy).toHaveBeenCalled();
    });
  });
});
