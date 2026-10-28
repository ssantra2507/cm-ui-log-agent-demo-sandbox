import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SmarTrackRulesQualifyingConditions } from 'projects/cm-midas-api';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { of } from 'rxjs';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { newConditionNode, nestConditions } from '../models/condition-tree';
import { messageToHtml } from 'src/cm-system-management/rule-indicator-processing/models/rule-indicator-processing.constants';
import { GROUP_NAME_PREFIX, LOGIC_MESSAGES } from '../models/worklist-rule-definition.constants';
import { CustomizeLogicModalComponent, LogicRow } from './customize-logic-modal.component';

describe('CustomizeLogicModalComponent', () => {
  let fixture: ComponentFixture<CustomizeLogicModalComponent>;
  let component: CustomizeLogicModalComponent;
  let modalRef: jasmine.SpyObj<BsModalRef>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let dialogs: string[];

  const cond = (name: string, op: 'And' | 'Or' = 'And', extra: Partial<SmarTrackRulesQualifyingConditions> = {}) => ({
    Variable: { OID: name.charCodeAt(0), Name: name },
    LogicalOperator: op,
    ...extra,
  });

  beforeEach(() => {
    modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    dialogs = [];
    modalService = jasmine.createSpyObj('BsModalService', ['show'], { onHidden: of(undefined) });
    modalService.show.and.callFake(((comp: unknown, options: { initialState?: Record<string, unknown> }) => {
      if (comp === MessageComponent) {
        dialogs.push(`${options?.initialState?.message}`);
      }
      return { content: {}, onHidden: of(undefined) };
    }) as never);

    TestBed.configureTestingModule({
      imports: [CustomizeLogicModalComponent],
      providers: [
        { provide: BsModalRef, useValue: modalRef },
        { provide: BsModalService, useValue: modalService },
      ],
    })
      // CmCoreModule's ModalModule.forRoot() shadows the BsModalService provider above.
      .overrideProvider(BsModalService, { useValue: modalService });
    fixture = TestBed.createComponent(CustomizeLogicModalComponent);
    component = fixture.componentInstance;
  });

  // ─── ngOnInit ───────────────────────────────────────────────────────────

  describe('ngOnInit', () => {
    it('clones the incoming conditions (editing never mutates the opener’s list) and selects the first row', () => {
      const source = nestConditions([cond('A'), cond('B')]);
      component.conditions = source;
      component.ngOnInit();
      expect(component.items()).not.toBe(source);
      expect(component.items().length).toBe(2);
      expect(component.items()[0].cond.Variable?.Name).toBe('A');
      expect(component.selection()).toEqual({ level: -1, index: 0, operator: false });
    });

    it('seeds groupCounter from the existing groups, so a later Add Group never collides', () => {
      component.conditions = nestConditions([cond('A'), { GroupName: `${GROUP_NAME_PREFIX}1`, LogicalOperator: 'And' }]);
      component.ngOnInit();
      component.onAddGroup();
      expect(component.items()[2].cond.GroupName).toBe(`${GROUP_NAME_PREFIX}2`);
    });

    it('selects nothing when the incoming list is empty', () => {
      component.conditions = [];
      component.ngOnInit();
      expect(component.selection()).toBeNull();
    });
  });

  // ─── caption ────────────────────────────────────────────────────────────

  it('caption names the rule', () => {
    component.ruleName = 'Discharge follow-up';
    expect(component.caption()).toBe('Edit Condition Logic - Discharge follow-up');
  });

  // ─── rows ───────────────────────────────────────────────────────────────

  describe('rows', () => {
    it('renders plain top-level conditions with an operator row between them, none after the last', () => {
      component.conditions = nestConditions([cond('A', 'And'), cond('B', 'Or')]);
      component.ngOnInit();
      const kinds = component.rows().map((r) => r.kind);
      expect(kinds).toEqual(['condition', 'operator', 'condition']);
    });

    it('renders a group’s members and member-operators, and the group’s own trailing operator when not last', () => {
      const group = newConditionNode({ GroupName: 'G1', LogicalOperator: 'And' });
      group.children = [newConditionNode(cond('A', 'And')), newConditionNode(cond('B', 'Or'))];
      component.conditions = [group, newConditionNode(cond('C'))];
      component.ngOnInit();
      const rows = component.rows();
      expect(rows.map((r) => r.kind)).toEqual(['group', 'member', 'memberOperator', 'member', 'operator', 'condition']);
      expect(rows[0].text).toBe('G1');
      expect(rows[1].selection).toEqual({ level: 0, index: 0, operator: false });
      expect(rows[2].selection).toEqual({ level: 0, index: 0, operator: true });
    });

    it('omits the group’s trailing operator row when the group is the last item', () => {
      const group = newConditionNode({ GroupName: 'G1', LogicalOperator: 'And' });
      group.children = [newConditionNode(cond('A'))];
      component.conditions = [newConditionNode(cond('C')), group];
      component.ngOnInit();
      const kinds = component.rows().map((r) => r.kind);
      expect(kinds).toEqual(['condition', 'operator', 'group', 'member']);
    });

    it('is empty for an empty list', () => {
      component.conditions = [];
      component.ngOnInit();
      expect(component.rows()).toEqual([]);
    });
  });

  // ─── selectedEntry / selectedIsGroup / selectedOperator ────────────────

  describe('selectedEntry / selectedIsGroup / selectedOperator', () => {
    it('resolves a top-level condition selection', () => {
      component.conditions = nestConditions([cond('A')]);
      component.ngOnInit();
      expect(component.selectedEntry()?.cond.Variable?.Name).toBe('A');
      expect(component.selectedIsGroup()).toBeFalse();
    });

    it('resolves a group selection and a group-member selection', () => {
      const group = newConditionNode({ GroupName: 'G1', LogicalOperator: 'And' });
      group.children = [newConditionNode(cond('A'))];
      component.conditions = [group];
      component.ngOnInit();
      expect(component.selectedIsGroup()).toBeTrue();
      component.selection.set({ level: 0, index: 0, operator: false });
      expect(component.selectedEntry()?.cond.Variable?.Name).toBe('A');
      expect(component.selectedIsGroup()).toBeFalse();
    });

    it('selectedOperator is "" when the current selection is not an operator row', () => {
      component.conditions = nestConditions([cond('A', 'Or'), cond('B')]);
      component.ngOnInit();
      expect(component.selectedOperator()).toBe('');
    });

    it('selectedOperator reads the top-level operator row', () => {
      component.conditions = nestConditions([cond('A', 'Or'), cond('B')]);
      component.ngOnInit();
      component.selection.set({ level: -1, index: 0, operator: true });
      expect(component.selectedOperator()).toBe('Or');
    });

    it('selectedOperator reads a group-member operator row', () => {
      const group = newConditionNode({ GroupName: 'G1', LogicalOperator: 'And' });
      group.children = [newConditionNode(cond('A', 'Or')), newConditionNode(cond('B'))];
      component.conditions = [group];
      component.ngOnInit();
      component.selection.set({ level: 0, index: 0, operator: true });
      expect(component.selectedOperator()).toBe('Or');
    });
  });

  // ─── canUp / canDown / ungroupLabel ─────────────────────────────────────

  describe('canUp / canDown', () => {
    it('disables Up on the first top-level row and Down on the last', () => {
      component.conditions = nestConditions([cond('A'), cond('B')]);
      component.ngOnInit();
      expect(component.canUp()).toBeFalse();
      component.selection.set({ level: -1, index: 1, operator: false });
      expect(component.canDown()).toBeFalse();
    });
  });

  describe('ungroupLabel', () => {
    it('is "Delete Group" for an empty group and "Ungroup" otherwise', () => {
      const empty = newConditionNode({ GroupName: 'G1', LogicalOperator: 'And' });
      const full = newConditionNode({ GroupName: 'G2', LogicalOperator: 'And' });
      full.children = [newConditionNode(cond('A'))];
      component.conditions = [empty, full];
      component.ngOnInit();
      expect(component.ungroupLabel()).toBe('Delete Group');
      component.selection.set({ level: -1, index: 1, operator: false });
      expect(component.ungroupLabel()).toBe('Ungroup');
    });
  });

  // ─── isSelected / select ────────────────────────────────────────────────

  describe('isSelected / select', () => {
    it('isSelected matches only the exact selection shape', () => {
      component.conditions = nestConditions([cond('A'), cond('B')]);
      component.ngOnInit();
      const row: LogicRow = { key: 'c1', selection: { level: -1, index: 0, operator: false }, text: 'A', kind: 'condition' };
      expect(component.isSelected(row)).toBeTrue();
      expect(component.isSelected({ ...row, selection: { level: -1, index: 1, operator: false } })).toBeFalse();
    });

    it('select() cancels an in-progress rename and sets the selection', () => {
      const group = newConditionNode({ GroupName: 'G1', LogicalOperator: 'And' });
      component.conditions = [group, newConditionNode(cond('A'))];
      component.ngOnInit();
      component.renaming.set(true);
      const row: LogicRow = { key: 'c2', selection: { level: -1, index: 1, operator: false }, text: 'A', kind: 'condition' };
      component.select(row);
      expect(component.renaming()).toBeFalse();
      expect(component.selection()).toEqual(row.selection);
    });
  });

  // ─── onAddGroup / onUngroup ─────────────────────────────────────────────

  describe('onAddGroup', () => {
    it('appends a new group and selects it', () => {
      component.conditions = nestConditions([cond('A', 'Or')]);
      component.ngOnInit();
      component.onAddGroup();
      expect(component.items().length).toBe(2);
      expect(component.items()[1].cond.GroupName).toBe(`${GROUP_NAME_PREFIX}1`);
      expect(component.selection()).toEqual({ level: -1, index: 1, operator: false });
    });
  });

  describe('onUngroup', () => {
    it('does nothing when the selection is not a group', () => {
      component.conditions = nestConditions([cond('A')]);
      component.ngOnInit();
      const before = component.items();
      component.onUngroup();
      expect(component.items()).toBe(before);
    });

    it('dissolves the selected group back to the top level', () => {
      const group = newConditionNode({ GroupName: 'G1', LogicalOperator: 'Or' });
      group.children = [newConditionNode(cond('A'))];
      component.conditions = [group];
      component.ngOnInit();
      component.onUngroup();
      expect(component.items().length).toBe(1);
      expect(component.items()[0].cond.Variable?.Name).toBe('A');
    });
  });

  // ─── onMoveUp / onMoveDown ──────────────────────────────────────────────

  describe('onMoveUp / onMoveDown', () => {
    it('onMoveDown swaps two top-level conditions', () => {
      component.conditions = nestConditions([cond('A'), cond('B')]);
      component.ngOnInit();
      component.onMoveDown();
      expect(component.items().map((n) => n.cond.Variable?.Name)).toEqual(['B', 'A']);
      expect(dialogs.length).toBe(0);
    });

    it('onMoveUp shows the legacy "not allowed" message and leaves the list untouched when disallowed', () => {
      component.conditions = nestConditions([cond('A'), cond('B')]);
      component.ngOnInit(); // selection starts on the first (only) movable-up-disabled row
      const before = component.items();
      component.onMoveUp();
      expect(component.items()).toBe(before);
      expect(dialogs).toEqual([LOGIC_MESSAGES.moveNotAllowed]);
    });
  });

  // ─── onNotChanged ───────────────────────────────────────────────────────

  describe('onNotChanged', () => {
    it('sets NotCondition on the selected entry', () => {
      component.conditions = nestConditions([cond('A')]);
      component.ngOnInit();
      component.onNotChanged({ detail: true } as CustomEvent<boolean>);
      expect(component.items()[0].cond.NotCondition).toBeTrue();
    });

    it('does nothing when there is no selected entry', () => {
      component.conditions = [];
      component.ngOnInit();
      expect(() => component.onNotChanged({ detail: true } as CustomEvent<boolean>)).not.toThrow();
    });

    it('does nothing when the value already matches (no-op short circuit)', () => {
      component.conditions = nestConditions([cond('A')]);
      component.ngOnInit();
      const before = component.items();
      component.onNotChanged({ detail: false } as CustomEvent<boolean>);
      expect(component.items()).toBe(before);
    });
  });

  // ─── onOperatorChanged ──────────────────────────────────────────────────

  describe('onOperatorChanged', () => {
    it('sets the operator for the whole level when an operator row is selected', () => {
      component.conditions = nestConditions([cond('A', 'And'), cond('B', 'And')]);
      component.ngOnInit();
      component.selection.set({ level: -1, index: 0, operator: true });
      component.onOperatorChanged({ detail: 'Or' } as CustomEvent<string>);
      expect(component.items().map((n) => n.cond.LogicalOperator)).toEqual(['Or', 'Or']);
    });

    it('does nothing when the selection is not an operator row', () => {
      component.conditions = nestConditions([cond('A', 'And'), cond('B', 'And')]);
      component.ngOnInit();
      const before = component.items();
      component.onOperatorChanged({ detail: 'Or' } as CustomEvent<string>);
      expect(component.items()).toBe(before);
    });

    it('does nothing for a value that is neither "And" nor "Or"', () => {
      component.conditions = nestConditions([cond('A', 'And'), cond('B', 'And')]);
      component.ngOnInit();
      component.selection.set({ level: -1, index: 0, operator: true });
      const before = component.items();
      component.onOperatorChanged({ detail: 'Bogus' } as CustomEvent<string>);
      expect(component.items()).toBe(before);
    });

    it('does nothing when the value already matches the current operator', () => {
      component.conditions = nestConditions([cond('A', 'Or'), cond('B', 'Or')]);
      component.ngOnInit();
      component.selection.set({ level: -1, index: 0, operator: true });
      const before = component.items();
      component.onOperatorChanged({ detail: 'Or' } as CustomEvent<string>);
      expect(component.items()).toBe(before);
    });
  });

  // ─── startRename / applyRename / cancelRename ──────────────────────────

  describe('startRename / applyRename / cancelRename', () => {
    it('startRename seeds the control with the group’s current name and opens the editor', () => {
      component.conditions = [newConditionNode({ GroupName: 'Old Name', LogicalOperator: 'And' })];
      component.ngOnInit();
      component.startRename();
      expect(component.renameControl.value).toBe('Old Name');
      expect(component.renaming()).toBeTrue();
    });

    it('startRename does nothing when the selection is not a group', () => {
      component.conditions = nestConditions([cond('A')]);
      component.ngOnInit();
      component.startRename();
      expect(component.renaming()).toBeFalse();
    });

    it('applyRename does nothing without a selection or a non-group selection', () => {
      component.conditions = nestConditions([cond('A')]);
      component.ngOnInit();
      component.applyRename();
      expect(component.renaming()).toBeFalse();
      expect(dialogs.length).toBe(0);
    });

    it('applyRename shows the legacy message and keeps editing open on a blank name', () => {
      component.conditions = [newConditionNode({ GroupName: 'G1', LogicalOperator: 'And' })];
      component.ngOnInit();
      component.renameControl.setValue('');
      component.renaming.set(true);
      component.applyRename();
      expect(dialogs).toEqual([messageToHtml(LOGIC_MESSAGES.blankLabel)]);
      expect(component.renaming()).toBeTrue();
    });

    it('applyRename commits a valid name and closes the editor', () => {
      component.conditions = [newConditionNode({ GroupName: 'G1', LogicalOperator: 'And' })];
      component.ngOnInit();
      component.renameControl.setValue('New Name');
      component.renaming.set(true);
      component.applyRename();
      expect(component.items()[0].cond.GroupName).toBe('New Name');
      expect(component.renaming()).toBeFalse();
    });

    it('cancelRename just closes the editor', () => {
      component.renaming.set(true);
      component.cancelRename();
      expect(component.renaming()).toBeFalse();
    });
  });

  // ─── onOk / onClose ─────────────────────────────────────────────────────

  describe('onOk', () => {
    it('refuses an empty group, selecting it and showing the legacy message', () => {
      const empty = newConditionNode({ GroupName: 'G1', LogicalOperator: 'And' });
      component.conditions = [newConditionNode(cond('A')), empty];
      component.ngOnInit();
      component.onOk();
      expect(dialogs).toEqual([LOGIC_MESSAGES.groupHasNoConditions('G1')]);
      expect(component.selection()).toEqual({ level: -1, index: 1, operator: false });
      expect(modalRef.hide).not.toHaveBeenCalled();
      expect(component.result).toBeNull();
    });

    it('hands back the edited list and hides on success', () => {
      component.conditions = nestConditions([cond('A')]);
      component.ngOnInit();
      component.onOk();
      expect(component.result).toEqual(component.items());
      expect(component.result).not.toBe(component.items());
      expect(modalRef.hide).toHaveBeenCalled();
    });
  });

  it('onClose() leaves result null and hides', () => {
    component.result = nestConditions([cond('A')]);
    component.onClose();
    expect(component.result).toBeNull();
    expect(modalRef.hide).toHaveBeenCalled();
  });
});
