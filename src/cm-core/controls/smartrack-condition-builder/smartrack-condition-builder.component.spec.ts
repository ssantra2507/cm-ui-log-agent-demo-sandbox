import { CommonModule } from '@angular/common';
import { Directive, forwardRef, NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ControlValueAccessor, FormArray, FormGroup, NG_VALUE_ACCESSOR, ReactiveFormsModule } from '@angular/forms';
import { DragDropModule } from '@angular/cdk/drag-drop';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, Subject } from 'rxjs';
import {
  ConditionLogicalOperator,
  SmarTrackRulesQualifyingConditions,
  SmarTrackVariableType,
} from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { LogicTreeComponent } from '../logic-tree/logic-tree.component';
import { SMARTRACK_CONDITION_SOURCE } from './smartrack-condition-source';
import { SmartrackConditionBuilderComponent } from './smartrack-condition-builder.component';
import { StConditionMessages } from './smartrack-condition-builder.messages';
import { SmartrackLogicTreeHost } from './smartrack-logic-tree-host';

@Directive({
  selector: 'cm-text[formControlName]',
  standalone: true,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => StubTextDirective), multi: true }],
})
class StubTextDirective implements ControlValueAccessor {
  writeValue(): void {}
  registerOnChange(): void {}
  registerOnTouched(): void {}
}

const AND = ConditionLogicalOperator.And;
const OR = ConditionLogicalOperator.Or;

const dictRow = (
  oid: number,
  name: string,
  extra: Partial<SmarTrackRulesQualifyingConditions> = {}
): SmarTrackRulesQualifyingConditions => ({
  Variable: { OID: oid, Name: name },
  ConditionType: SmarTrackVariableType.Dictionary,
  LogicalOperator: AND,
  ConditionValues: [{ Value: { OID: oid * 10, Name: `${name} value` } }],
  ...extra,
});

const groupRow = (
  name: string,
  extra: Partial<SmarTrackRulesQualifyingConditions> = {}
): SmarTrackRulesQualifyingConditions => ({
  GroupName: name,
  LogicalOperator: AND,
  ...extra,
});

describe('SmartrackConditionBuilderComponent', () => {
  let fixture: ComponentFixture<SmartrackConditionBuilderComponent>;
  let component: SmartrackConditionBuilderComponent;
  let host: SmartrackLogicTreeHost;
  let modalService: jasmine.SpyObj<BsModalService>;
  let validityChanges: boolean[];
  let edits: number;

  const settle = async (): Promise<void> => {
    fixture.detectChanges();
    await fixture.whenStable();
    TestBed.tick();
    fixture.detectChanges();
  };

  const create = async (
    rows: SmarTrackRulesQualifyingConditions[] = [],
    inputs: Record<string, unknown> = {}
  ): Promise<void> => {
    fixture = TestBed.createComponent(SmartrackConditionBuilderComponent);
    component = fixture.componentInstance;
    host = fixture.debugElement.injector.get(SmartrackLogicTreeHost);
    validityChanges = [];
    edits = 0;
    component.validityChange.subscribe((v) => validityChanges.push(v));
    component.edited.subscribe(() => edits++);
    fixture.componentRef.setInput('functionCode', 'STDF');
    fixture.componentRef.setInput('conditions', rows);
    Object.entries(inputs).forEach(([key, value]) => fixture.componentRef.setInput(key, value));
    await settle();
  };

  const rootConditions = (): FormArray => component.root().get('Conditions') as FormArray;
  const lastRows = (): SmarTrackRulesQualifyingConditions[] => component.conditions();
  const modalClosedWith = (value: string): Subject<void> => {
    const hidden = new Subject<void>();
    modalService.show.and.returnValue({ onHidden: hidden, content: { value } } as any);
    return hidden;
  };

  beforeEach(async () => {
    modalService = jasmine.createSpyObj<BsModalService>('BsModalService', ['show']);
    modalService.show.and.returnValue({ onHidden: new Subject<void>(), content: {} } as any);
    await TestBed.configureTestingModule({
      imports: [SmartrackConditionBuilderComponent],
      providers: [
        { provide: BsModalService, useValue: modalService },
        {
          provide: SMARTRACK_CONDITION_SOURCE,
          useValue: {
            conditionNew: () => of({}),
            validateValue: () => of({ ValidResult: true }),
          },
        },
      ],
    })
      .overrideComponent(SmartrackConditionBuilderComponent, {
        set: { imports: [CommonModule, ReactiveFormsModule, LogicTreeComponent], schemas: [NO_ERRORS_SCHEMA] },
      })
      .overrideComponent(LogicTreeComponent, {
        set: {
          imports: [CommonModule, ReactiveFormsModule, DragDropModule, StubTextDirective],
          schemas: [NO_ERRORS_SCHEMA],
        },
      })
      .compileComponents();
  });

  describe('loading', () => {
    it('builds the tree from the flat rows and reports it valid', async () => {
      await create([dictRow(1, 'Unit'), dictRow(2, 'Severity')]);
      expect(rootConditions().length).toBe(2);
      expect(component.count()).toBe(2);
      expect(component.logicMode()).toBe('And');
      expect(validityChanges).toEqual([true]);
      expect(edits).toBe(0);
    });

    it('infers Custom from a group and renders the tree', async () => {
      await create([dictRow(1, 'Unit'), groupRow('G1'), dictRow(2, 'Age', { ContainedBy: 'G1' })]);
      expect(component.logicMode()).toBe('Custom');
      expect(component.isCustom()).toBeTrue();
      expect(fixture.nativeElement.querySelector('cm-logic-tree')).not.toBeNull();
    });

    it('treats null conditions as none once it has emitted', async () => {
      await create([dictRow(1, 'Unit')]);
      rootConditions().at(0).get('ValueMode').setValue('missing');
      fixture.componentRef.setInput('conditions', null);
      await settle();
      expect(rootConditions().length).toBe(0);
      expect(component.showEmptyState()).toBeTrue();
    });

    it('keeps its tree for a null input before it has emitted', async () => {
      await create([dictRow(1, 'Unit')]);
      fixture.componentRef.setInput('conditions', null);
      await settle();
      expect(rootConditions().length).toBe(1);
    });

    it('stays in Custom when alwaysCustom is on', async () => {
      await create([dictRow(1, 'Unit')], { alwaysCustom: true });
      expect(component.logicMode()).toBe('Custom');
      expect(component.showEmptyState()).toBeFalse();
    });

    it('loads disabled while read-only and enables when editable again', async () => {
      await create([dictRow(1, 'Unit')], { readOnly: true });
      expect(component.root().disabled).toBeTrue();
      fixture.componentRef.setInput('readOnly', false);
      await settle();
      expect(component.root().disabled).toBeFalse();
      fixture.componentRef.setInput('readOnly', true);
      await settle();
      expect(component.root().disabled).toBeTrue();
    });

    it('ignores a read-only change with no tree', async () => {
      await create([dictRow(1, 'Unit')]);
      component.root.set(null);
      fixture.componentRef.setInput('readOnly', true);
      await settle();
      expect(component.root()).toBeNull();
    });

    it('does not rebuild for its own emission', async () => {
      await create([dictRow(1, 'Unit')]);
      const before = component.root();
      component.addCondition();
      await settle();
      expect(component.root()).toBe(before);
    });

    it('unsubscribes from the old tree on rebuild and on destroy', async () => {
      await create([dictRow(1, 'Unit')]);
      const first = (component as any).rootSubscription;
      const unsubscribe = spyOn(first, 'unsubscribe').and.callThrough();
      fixture.componentRef.setInput('conditions', [dictRow(2, 'Age')]);
      await settle();
      expect(unsubscribe).toHaveBeenCalled();
      const second = spyOn((component as any).rootSubscription, 'unsubscribe').and.callThrough();
      fixture.destroy();
      expect(second).toHaveBeenCalled();
    });
  });

  describe('derived state', () => {
    it('shows the toolbar for actions, conditions or Custom', async () => {
      await create([], { showActions: false });
      expect(component.showToolbar()).toBeFalse();
      component.logicMode.set('Custom');
      expect(component.showToolbar()).toBeTrue();
      component.logicMode.set('And');
      component.count.set(1);
      expect(component.showToolbar()).toBeTrue();
    });

    it('follows showActions alone when alwaysCustom is on', async () => {
      await create([dictRow(1, 'Unit')], { alwaysCustom: true, showActions: false });
      expect(component.showToolbar()).toBeFalse();
      fixture.componentRef.setInput('showActions', true);
      expect(component.showToolbar()).toBeTrue();
    });

    it('shows the transient radio value while the prompt is open', async () => {
      await create();
      expect(component.shownLogic()).toBe('And');
      component.radioValue.set('Or');
      expect(component.shownLogic()).toBe('Or');
    });

    it('disables Logic below the minimum count and while read-only', async () => {
      await create([dictRow(1, 'Unit')]);
      expect(component.logicDisabled()).toBeTrue();
      fixture.componentRef.setInput('logicMinConditions', 1);
      expect(component.logicDisabled()).toBeFalse();
      fixture.componentRef.setInput('readOnly', true);
      expect(component.logicDisabled()).toBeTrue();
    });
  });

  describe('settled', () => {
    it('resolves with the current validity when nothing is pending', async () => {
      await create([dictRow(1, 'Unit')]);
      await expectAsync(component.settled()).toBeResolvedTo(true);
    });

    it('waits for a pending server value check', async () => {
      await create([
        {
          Variable: { OID: 3, Name: 'Notes' },
          ConditionType: SmarTrackVariableType.FreeText,
          LogicalOperator: AND,
          ConditionValues: [{ Value: { OID: 0, Name: '=abc' } }],
        },
      ]);
      ((rootConditions().at(0).get('Values') as FormArray).at(0) as FormGroup).get('text').setValue('xyz');
      expect(component.root().pending).toBeTrue();
      const result = await component.settled();
      expect(component.root().pending).toBeFalse();
      expect(result).toBeTrue();
    });

    it('is false without a tree', async () => {
      await create();
      component.root.set(null);
      await expectAsync(component.settled()).toBeResolvedTo(false);
    });
  });

  describe('reveal', () => {
    it('asks the tree to reveal a condition', async () => {
      await create([dictRow(1, 'Unit')]);
      const tree = fixture.debugElement.query((de) => de.componentInstance instanceof LogicTreeComponent)
        .componentInstance as LogicTreeComponent;
      const reveal = spyOn(tree, 'reveal');
      component.reveal(0);
      expect(reveal).toHaveBeenCalledWith(0);
    });

    it('does nothing before the tree renders', async () => {
      await create();
      component.root.set(null);
      fixture.detectChanges();
      expect(() => component.reveal(0)).not.toThrow();
    });
  });

  describe('revealErrors', () => {
    it('expands only the groups that hold a problem and repaints the tree', async () => {
      await create([
        groupRow('G1'),
        dictRow(1, 'Unit', { ContainedBy: 'G1' }),
        groupRow('G2'),
        dictRow(2, 'Age', { ContainedBy: 'G2' }),
      ]);
      const [g1, g2] = host.allGroups(component.root());
      g1.get('ExpandNode').setValue(false);
      g2.get('ExpandNode').setValue(false);
      (g2.get('Conditions') as FormArray).clear();
      const tick = host.revealErrorsTick();
      component.revealErrors();
      expect(g1.get('ExpandNode').value).toBeFalse();
      expect(g2.get('ExpandNode').value).toBeTrue();
      expect(component.root().touched).toBeTrue();
      expect(host.revealErrorsTick()).toBe(tick + 1);
    });

    it('expands an invalid group', async () => {
      await create([groupRow('G1'), dictRow(1, 'Unit', { ContainedBy: 'G1' })]);
      const [g1] = host.allGroups(component.root());
      g1.get('ExpandNode').setValue(false);
      g1.get('GroupName').setValue('');
      component.revealErrors();
      expect(g1.get('ExpandNode').value).toBeTrue();
    });

    it('runs when the host flags a blocked save', async () => {
      await create([dictRow(1, 'Unit')]);
      const reveal = spyOn(component, 'revealErrors').and.callThrough();
      fixture.componentRef.setInput('submittedInvalid', true);
      await settle();
      expect(reveal).toHaveBeenCalled();
    });

    it('does nothing without a tree', async () => {
      await create();
      component.root.set(null);
      expect(() => component.revealErrors()).not.toThrow();
    });
  });

  describe('Logic radio', () => {
    const pick = (value?: string): void => component.onLogicChange({ detail: value } as CustomEvent<string>);

    it('ignores a change while Logic is disabled or unchanged', async () => {
      await create([dictRow(1, 'Unit')]);
      pick('Or');
      expect(component.logicMode()).toBe('And');
      fixture.componentRef.setInput('logicMinConditions', 1);
      pick('And');
      pick(undefined);
      expect(component.logicMode()).toBe('And');
      expect(edits).toBe(0);
    });

    it('switches between AND and OR, rewriting every row', async () => {
      await create([dictRow(1, 'Unit'), dictRow(2, 'Age')]);
      pick('Or');
      expect(component.logicMode()).toBe('Or');
      expect(lastRows().every((r) => r.LogicalOperator === OR)).toBeTrue();
      expect(edits).toBe(1);
    });

    it('enters Custom', async () => {
      await create([dictRow(1, 'Unit'), dictRow(2, 'Age')]);
      pick('Custom');
      expect(component.isCustom()).toBeTrue();
    });

    it('leaves a plain Custom tree without asking', async () => {
      await create([dictRow(1, 'Unit'), dictRow(2, 'Age')]);
      pick('Custom');
      pick('Or');
      expect(modalService.show).not.toHaveBeenCalled();
      expect(component.logicMode()).toBe('Or');
    });

    it('asks before flattening groups, and flattens on OK', async () => {
      await create([dictRow(1, 'Unit'), groupRow('G1'), dictRow(2, 'Age', { ContainedBy: 'G1', NotCondition: true })]);
      const hidden = modalClosedWith('ok');
      pick('Or');
      expect(modalService.show).toHaveBeenCalledWith(MessageComponent, jasmine.anything());
      const shown = modalService.show.calls.mostRecent().args[1] as any;
      expect(shown.initialState.message).toContain('reset the condition operators to OR');
      expect(component.shownLogic()).toBe('Or');
      hidden.next();
      expect(component.logicMode()).toBe('Or');
      expect(component.radioValue()).toBeNull();
      expect(host.allGroups(component.root()).length).toBe(0);
      expect(host.allLeaves(component.root()).every((l) => l.get('Not').value === false)).toBeTrue();
    });

    it('keeps Custom when the prompt is cancelled', async () => {
      await create([dictRow(1, 'Unit'), dictRow(2, 'Age', { NotCondition: true })]);
      const hidden = modalClosedWith('cancel');
      pick('And');
      const shown = modalService.show.calls.mostRecent().args[1] as any;
      expect(shown.initialState.message).toContain('to AND');
      hidden.next();
      expect(component.logicMode()).toBe('Custom');
      expect(component.radioValue()).toBeNull();
    });

    it('asks for a NOT group too', async () => {
      await create([
        groupRow('G1', { NotCondition: true }),
        dictRow(1, 'Unit', { ContainedBy: 'G1' }),
        dictRow(2, 'Age'),
      ]);
      modalClosedWith('cancel');
      pick('And');
      expect(modalService.show).toHaveBeenCalled();
    });

    it('tolerates a dialog with no hidden stream', async () => {
      await create([dictRow(1, 'Unit'), groupRow('G1'), dictRow(2, 'Age', { ContainedBy: 'G1' })]);
      modalService.show.and.returnValue({ content: {} } as any);
      expect(() => pick('And')).not.toThrow();
    });

    it('applies the mode directly without a tree', async () => {
      await create([dictRow(1, 'Unit'), dictRow(2, 'Age')]);
      component.logicMode.set('Custom');
      component.root.set(null);
      pick('Or');
      expect(component.logicMode()).toBe('Or');
    });
  });

  describe('Edit...', () => {
    it('switches to Custom', async () => {
      await create([dictRow(1, 'Unit'), dictRow(2, 'Age')]);
      component.editLogic();
      expect(component.logicMode()).toBe('Custom');
    });

    it('does nothing while disabled or already Custom', async () => {
      await create([dictRow(1, 'Unit')]);
      component.editLogic();
      expect(component.logicMode()).toBe('And');
      fixture.componentRef.setInput('logicMinConditions', 1);
      component.logicMode.set('Custom');
      component.editLogic();
      expect(edits).toBe(0);
    });
  });

  describe('adding', () => {
    it('adds a condition once every condition is complete', async () => {
      await create([dictRow(1, 'Unit')]);
      expect(component.canAddCondition()).toBeTrue();
      component.addCondition();
      expect(rootConditions().length).toBe(2);
      expect(component.root().dirty).toBeTrue();
      expect(component.canAddCondition()).toBeFalse();
    });

    describe('reveals the new row (AB#1801061)', () => {
      const spyOnReveal = (): jasmine.Spy => {
        const tree = fixture.debugElement.query((de) => de.componentInstance instanceof LogicTreeComponent)
          .componentInstance as LogicTreeComponent;
        return spyOn(tree, 'reveal');
      };

      it('scrolls to the added condition once it has rendered', async () => {
        await create([dictRow(1, 'Unit')]);
        const reveal = spyOnReveal();
        component.addCondition();
        expect(reveal).not.toHaveBeenCalled();
        await settle();
        expect(reveal).toHaveBeenCalledOnceWith(1);
      });

      it('scrolls to the added group once it has rendered', async () => {
        await create([dictRow(1, 'Unit'), dictRow(2, 'Room')]);
        const reveal = spyOnReveal();
        component.addGroup();
        await settle();
        expect(reveal).toHaveBeenCalledOnceWith(rootConditions().length - 1);
      });

      it('does not scroll when the add is refused', async () => {
        await create([dictRow(1, 'Unit')], { readOnly: true });
        const reveal = spyOnReveal();
        component.addCondition();
        await settle();
        expect(reveal).not.toHaveBeenCalled();
      });
    });

    const noValueRows = (): SmarTrackRulesQualifyingConditions[] => [
      { Variable: { OID: 3, Name: 'Notes' }, ConditionType: SmarTrackVariableType.FreeText, LogicalOperator: AND },
      {
        Variable: { OID: 4, Name: 'Flag' },
        ConditionType: SmarTrackVariableType.SetOfCodes,
        LogicalOperator: AND,
        SetItems: [{ InternalValue: 'Y' }, { InternalValue: 'N' }],
      },
    ];

    it('requires a value by default before adding', async () => {
      await create(noValueRows());
      expect(rootConditions().at(0).valid).toBeTrue();
      expect(rootConditions().at(1).errors).toEqual({ checkboxValueRequired: StConditionMessages.checkboxValueRequired });
      expect(component.canAddCondition()).toBeFalse();
      expect(component.canAddGroup()).toBeFalse();
    });

    it('allows adding a condition with no value when valueRequired is off', async () => {
      await create(noValueRows(), { valueRequired: false });
      expect(component.root().valid).toBeTrue();
      expect(component.canAddCondition()).toBeTrue();
      expect(component.canAddGroup()).toBeTrue();
    });

    it('re-applies the value rule when valueRequired changes', async () => {
      await create(noValueRows(), { valueRequired: false });
      fixture.componentRef.setInput('valueRequired', true);
      await settle();
      expect(component.root().valid).toBeFalse();
      expect(component.canAddCondition()).toBeFalse();
    });

    it('lifts the value rule when valueRequired is switched off', async () => {
      await create(noValueRows());
      expect(component.canAddCondition()).toBeFalse();
      fixture.componentRef.setInput('valueRequired', false);
      await settle();
      expect(component.root().valid).toBeTrue();
      expect(component.canAddCondition()).toBeTrue();
      expect(validityChanges[validityChanges.length - 1]).toBeTrue();
    });

    it('reports the tree invalid by default and valid with valueRequired off', async () => {
      await create(noValueRows());
      expect(validityChanges[validityChanges.length - 1]).toBeFalse();
      await create(noValueRows(), { valueRequired: false });
      expect(validityChanges[validityChanges.length - 1]).toBeTrue();
    });

    it('ignores Add condition and Add group while a value is missing by default', async () => {
      await create(noValueRows(), { alwaysCustom: true });
      component.addCondition();
      component.addGroup();
      expect(rootConditions().length).toBe(2);
      expect(host.allGroups(component.root()).length).toBe(0);
    });

    it('adds a condition and a group with values missing when valueRequired is off', async () => {
      await create(noValueRows(), { alwaysCustom: true, valueRequired: false });
      component.addCondition();
      expect(rootConditions().length).toBe(3);
      rootConditions().removeAt(2);
      component.addGroup();
      expect(host.allGroups(component.root()).length).toBe(1);
    });

    it('lets an Is Not Entered condition through by default', async () => {
      await create([
        {
          Variable: { OID: 3, Name: 'Notes' },
          ConditionType: SmarTrackVariableType.FreeText,
          LogicalOperator: AND,
          CheckIfDataMissing: true,
        },
      ]);
      expect(component.canAddCondition()).toBeTrue();
    });

    it('disables the toolbar Add condition and Add group buttons by default', async () => {
      await create(noValueRows(), { alwaysCustom: true });
      const button = (id: string): HTMLElement => fixture.nativeElement.querySelector(`[data-testid="${id}"]`);
      expect(button(component.testIds.addConditionBtn).hasAttribute('disabled')).toBeTrue();
      expect(button(component.testIds.addGroupBtn).hasAttribute('disabled')).toBeTrue();
    });

    it('enables the toolbar Add condition and Add group buttons with valueRequired off', async () => {
      await create(noValueRows(), { alwaysCustom: true, valueRequired: false });
      const button = (id: string): HTMLElement => fixture.nativeElement.querySelector(`[data-testid="${id}"]`);
      expect(button(component.testIds.addConditionBtn).hasAttribute('disabled')).toBeFalse();
      expect(button(component.testIds.addGroupBtn).hasAttribute('disabled')).toBeFalse();
    });

    it('disables Duplicate on a condition with no value by default only', async () => {
      const duplicateDisabled = (): boolean => {
        const tree = fixture.debugElement.query(By.directive(LogicTreeComponent)).componentInstance as LogicTreeComponent;
        const items = tree.conditionMenuItems(true, rootConditions().at(0) as FormGroup) as Array<{ key: string; disabled: boolean }>;
        return items.find((i) => i.key === 'Duplicate').disabled;
      };
      await create(noValueRows());
      expect(duplicateDisabled()).toBeTrue();
      await create(noValueRows(), { valueRequired: false });
      expect(duplicateDisabled()).toBeFalse();
    });

    it('re-enables Add condition and Add group once a duplicated condition has been checked', async () => {
      await create(
        [
          {
            Variable: { OID: 3, Name: 'Notes' },
            ConditionType: SmarTrackVariableType.FreeText,
            LogicalOperator: AND,
            ConditionValues: [{ Value: { OID: 0, Name: '=abc' } }],
          },
        ],
        { alwaysCustom: true }
      );
      // Waits on the debounced server value check itself rather than a fixed delay
      await component.settled();
      await settle();
      expect(component.canAddCondition()).toBeTrue();

      const tree = fixture.debugElement.query(By.directive(LogicTreeComponent)).componentInstance as LogicTreeComponent;
      tree.duplicateAt(component.root(), 0);
      expect(rootConditions().length).toBe(2);
      expect(component.canAddCondition()).toBeFalse();

      expect(component.root().pending).toBeTrue();
      await component.settled();
      await settle();
      const button = (id: string): HTMLElement => fixture.nativeElement.querySelector(`[data-testid="${id}"]`);
      expect(component.root().pending).toBeFalse();
      expect(component.canAddCondition()).toBeTrue();
      expect(component.canAddGroup()).toBeTrue();
      expect(button(component.testIds.addConditionBtn).hasAttribute('disabled')).toBeFalse();
      expect(button(component.testIds.addGroupBtn).hasAttribute('disabled')).toBeFalse();
    });

    it('will not add while read-only, incomplete or without a tree', async () => {
      await create([dictRow(1, 'Unit')], { readOnly: true });
      component.addCondition();
      expect(rootConditions().length).toBe(1);
      fixture.componentRef.setInput('readOnly', false);
      await settle();
      component.addCondition();
      component.addCondition();
      expect(rootConditions().length).toBe(2);
      component.root.set(null);
      expect(() => component.addCondition()).not.toThrow();
    });

    it('enables Add group only from two conditions, as legacy Edit Logic', async () => {
      await create([dictRow(1, 'Unit')], { alwaysCustom: true });
      const button = (id: string): HTMLElement => fixture.nativeElement.querySelector(`[data-testid="${id}"]`);
      expect(component.canAddCondition()).toBeTrue();
      expect(component.canAddGroup()).toBeFalse();
      expect(button(component.testIds.addGroupBtn).hasAttribute('disabled')).toBeTrue();
      component.addGroup();
      expect(host.allGroups(component.root()).length).toBe(0);

      rootConditions().push(host.newCondition((rootConditions().at(0) as FormGroup).getRawValue()));
      component.onTreeChanged();
      await settle();
      expect(component.canAddGroup()).toBeTrue();
      expect(button(component.testIds.addGroupBtn).hasAttribute('disabled')).toBeFalse();
    });

    it('adds a group seeded with a condition and switches to Custom', async () => {
      await create([dictRow(1, 'Unit'), dictRow(2, 'Age')]);
      component.addGroup();
      const [added] = host.allGroups(component.root());
      expect(component.isCustom()).toBeTrue();
      expect((added.get('Conditions') as FormArray).length).toBe(1);
      expect(added.get('LogicalOperator').value).toBe('And');
    });

    it('waits for the seeded condition to be complete before adding another group', async () => {
      await create([dictRow(1, 'Unit'), dictRow(2, 'Age')]);
      component.addGroup();
      const [added] = host.allGroups(component.root());
      expect(component.canAddGroup()).toBeFalse();
      component.addGroup();
      expect(host.allGroups(component.root()).length).toBe(1);

      (added.get('Conditions') as FormArray).setControl(0, host.newCondition((rootConditions().at(0) as FormGroup).getRawValue()));
      expect(component.canAddGroup()).toBeTrue();
      component.addGroup();
      expect(host.allGroups(component.root()).length).toBe(2);
    });

    it('falls back to And for a root with no operator', async () => {
      await create([dictRow(1, 'Unit'), dictRow(2, 'Age')]);
      component.root().get('LogicalOperator').setValue('');
      component.addGroup();
      expect(host.allGroups(component.root())[0].get('LogicalOperator').value).toBe('And');
    });

    it('will not add a group while read-only or without a tree', async () => {
      await create([dictRow(1, 'Unit')], { readOnly: true });
      expect(component.canAddGroup()).toBeFalse();
      component.addGroup();
      expect(host.allGroups(component.root()).length).toBe(0);
      component.root.set(null);
      expect(() => component.addGroup()).not.toThrow();
    });
  });

  describe('tree events', () => {
    it('writes the rows back on a tree change', async () => {
      await create([dictRow(1, 'Unit'), dictRow(2, 'Age')]);
      rootConditions().removeAt(1, { emitEvent: false });
      component.onTreeChanged();
      expect(lastRows().length).toBe(1);
      expect(edits).toBe(1);
    });

    it('does not re-emit identical rows', async () => {
      await create([dictRow(1, 'Unit')]);
      component.onTreeChanged();
      expect(edits).toBe(0);
    });

    it('writes the rows back on a value edit', async () => {
      await create([dictRow(1, 'Unit'), dictRow(2, 'Age')]);
      rootConditions().at(0).get('ValueMode').setValue('missing');
      expect(lastRows()[0].CheckIfDataMissing).toBeTrue();
    });

    it('falls back from Custom below the minimum count', async () => {
      await create([dictRow(1, 'Unit'), dictRow(2, 'Age')]);
      component.logicMode.set('Custom');
      rootConditions().removeAt(1, { emitEvent: false });
      component.onTreeChanged();
      expect(component.logicMode()).toBe('And');
    });

    it('falls back to And for a root with no operator', async () => {
      await create([dictRow(1, 'Unit'), dictRow(2, 'Age')]);
      component.logicMode.set('Custom');
      component.root().get('LogicalOperator').setValue('', { emitEvent: false });
      rootConditions().removeAt(1, { emitEvent: false });
      component.onTreeChanged();
      expect(component.logicMode()).toBe('And');
    });

    it('keeps Custom below the minimum count while a NOT is set', async () => {
      await create([dictRow(1, 'Unit'), dictRow(2, 'Age', { NotCondition: true })]);
      rootConditions().removeAt(0, { emitEvent: false });
      component.onTreeChanged();
      expect(component.logicMode()).toBe('Custom');
    });

    it('does nothing on a tree change without a tree', async () => {
      await create([dictRow(1, 'Unit')]);
      component.root.set(null);
      component.onTreeChanged();
      expect(edits).toBe(0);
    });

    it('explains a rejected move', async () => {
      await create([dictRow(1, 'Unit')]);
      component.onMoveRejected();
      const shown = modalService.show.calls.mostRecent().args[1] as any;
      expect(shown.initialState.message).toBe(StConditionMessages.moveNotAllowed);
    });
  });

  describe('validity', () => {
    it('reports an invalid group and only emits on a change', async () => {
      await create([groupRow('G1'), dictRow(1, 'Unit', { ContainedBy: 'G1' })]);
      const [g1] = host.allGroups(component.root());
      (g1.get('Conditions') as FormArray).clear();
      component.onTreeChanged();
      component.onTreeChanged();
      expect(validityChanges).toEqual([true, false]);
    });

    it('treats a disabled tree as valid', async () => {
      await create([dictRow(1, 'Unit')]);
      rootConditions().at(0).get('Field').setValue(null);
      expect(validityChanges[validityChanges.length - 1]).toBeFalse();
      fixture.componentRef.setInput('readOnly', true);
      await settle();
      expect(validityChanges[validityChanges.length - 1]).toBeTrue();
    });

    it('holds the last validity while a server check is pending', async () => {
      await create([
        {
          Variable: { OID: 3, Name: 'Notes' },
          ConditionType: SmarTrackVariableType.FreeText,
          LogicalOperator: AND,
          ConditionValues: [{ Value: { OID: 0, Name: '=abc' } }],
        },
      ]);
      const before = [...validityChanges];
      ((rootConditions().at(0).get('Values') as FormArray).at(0) as FormGroup).get('text').setValue('xyz');
      expect(component.root().pending).toBeTrue();
      expect(validityChanges).toEqual(before);
      await component.settled();
    });

    it('rejects a FreeText value with an invalid cache character before the server check', async () => {
      await create([
        {
          Variable: { OID: 3, Name: 'Notes' },
          ConditionType: SmarTrackVariableType.FreeText,
          LogicalOperator: AND,
          ConditionValues: [{ Value: { OID: 0, Name: '=abc' } }],
        },
      ]);
      const text = ((rootConditions().at(0).get('Values') as FormArray).at(0) as FormGroup).get('text');
      text.setValue('~');
      expect(text.pending).toBeFalse();
      expect(text.errors).toEqual({ invalidCacheCharacters: '~' });
      expect(Utilities.validationError(text)).toBe('Cannot contain ~');
    });
  });

  describe('touched (pill restore)', () => {
    it('re-marks the stored touched fields on the first tree, so their errors stay shown', async () => {
      await create([dictRow(1, 'A'), dictRow(2, 'B')], { touched: ['Conditions.1.Field'] });
      expect(rootConditions().at(1).get('Field').touched).toBeTrue();
      expect(rootConditions().at(0).get('Field').touched).toBeFalse();
      expect(component.touched()).toEqual(['Conditions.1.Field']);
    });

    it('ignores stored paths that no longer exist in the tree', async () => {
      await create([dictRow(1, 'A')], { touched: ['Conditions.4.Field'] });
      expect(component.touched()).toEqual([]);
    });

    it('reports a field touched on blur', async () => {
      await create([dictRow(1, 'A')]);
      rootConditions().at(0).get('Field').markAsTouched();
      fixture.nativeElement.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
      await Promise.resolve();
      expect(component.touched()).toEqual(['Conditions.0.Field']);
    });

    it('does not carry the touched fields over to conditions the host replaces later', async () => {
      await create([dictRow(1, 'A')], { touched: ['Conditions.0.Field'] });
      fixture.componentRef.setInput('conditions', [dictRow(5, 'E')]);
      await settle();
      expect(rootConditions().at(0).get('Field').touched).toBeFalse();
      expect(component.touched()).toEqual([]);
    });
  });
});
