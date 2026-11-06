import { CommonModule } from '@angular/common';
import { Directive, forwardRef, NO_ERRORS_SCHEMA, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import {
  AbstractControl,
  ControlValueAccessor,
  FormArray,
  FormControl,
  FormGroup,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { CdkDrag, CdkDragDrop, CdkDropList, DragDropModule } from '@angular/cdk/drag-drop';
import { Utilities } from 'src/cm-core/classes/utilities';
import { LOGIC_TREE_HOST, LogicTreeHost } from './logic-tree-host';
import { LogicTreeComponent } from './logic-tree.component';
import { LogicTreeTestIds } from './logic-tree.testids';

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

type TestHost = LogicTreeHost & {
  newCondition: jasmine.Spy;
  newGroup: jasmine.Spy;
  groupProblem: jasmine.Spy;
  revealErrorsTick?: WritableSignal<number>;
};

const leaf = (name = ''): FormGroup => new FormGroup({ Name: new FormControl(name), Not: new FormControl(false) });

const group = (name: string, children: AbstractControl[] = [], operator = 'And'): FormGroup =>
  new FormGroup({
    IsGroup: new FormControl(true),
    GroupName: new FormControl(name, Validators.required),
    LogicalOperator: new FormControl(operator),
    ExpandNode: new FormControl(true),
    Not: new FormControl(false),
    Conditions: new FormArray(children),
  });

const root = (children: AbstractControl[] = [], operator = 'And'): FormGroup =>
  new FormGroup({ LogicalOperator: new FormControl(operator), Conditions: new FormArray(children) });

const childrenOf = (node: FormGroup): AbstractControl[] => (node.get('Conditions') as FormArray).controls;

const dropEvent = (
  previous: { node: FormGroup; depth: number },
  current: { node: FormGroup; depth: number },
  previousIndex: number,
  currentIndex: number,
  sameList = false
): CdkDragDrop<{ node: FormGroup; depth: number }> => {
  const previousContainer = { data: previous } as CdkDropList;
  const container = sameList ? previousContainer : ({ data: current } as CdkDropList);
  return { previousContainer, container, previousIndex, currentIndex } as CdkDragDrop<{
    node: FormGroup;
    depth: number;
  }>;
};

describe('LogicTreeComponent', () => {
  let fixture: ComponentFixture<LogicTreeComponent>;
  let component: LogicTreeComponent;
  let host: TestHost;

  const setup = (overrides: Partial<LogicTreeHost> = {}, withTick = true): void => {
    host = {
      newCondition: jasmine
        .createSpy('newCondition')
        .and.callFake((seed?: { Name?: string }) => leaf(seed?.Name ?? '')),
      newGroup: jasmine
        .createSpy('newGroup')
        .and.callFake((existing: number, operator: string) => group(`Group ${existing + 1}`, [], operator)),
      isGroup: (node: FormGroup) => node?.get('IsGroup')?.value === true,
      groupProblem: jasmine.createSpy('groupProblem').and.returnValue(''),
      ...(withTick ? { revealErrorsTick: signal(0) } : {}),
      ...overrides,
    } as TestHost;

    TestBed.configureTestingModule({
      imports: [LogicTreeComponent],
      providers: [{ provide: LOGIC_TREE_HOST, useValue: host }],
    }).overrideComponent(LogicTreeComponent, {
      set: {
        imports: [CommonModule, ReactiveFormsModule, DragDropModule, StubTextDirective],
        schemas: [NO_ERRORS_SCHEMA],
      },
    });
    fixture = TestBed.createComponent(LogicTreeComponent);
    component = fixture.componentInstance;
  };

  const render = (tree: FormGroup): void => {
    fixture.componentRef.setInput('group', tree);
    fixture.detectChanges();
  };

  describe('test ids', () => {
    beforeEach(() => setup());

    it('defaults to the logic-tree prefix', () => {
      expect(component.testIds).toEqual(LogicTreeTestIds);
    });

    it('rewrites the prefix of every id', () => {
      component.testIdPrefix = 'logic-group';
      expect(component.testIds['operator']).toBe('logic-group-operator');
      expect(component.testIds['addGroupBtn']).toBe('logic-group-add-group-btn');
    });

    it('keeps the default prefix for an empty one', () => {
      component.testIdPrefix = '';
      expect(component.testIds['operator']).toBe('logic-tree-operator');
    });
  });

  describe('repaint signal', () => {
    it('marks the view for check when the host bumps revealErrorsTick', () => {
      setup();
      render(root([leaf('a')]));
      const markForCheck = spyOn((component as any).cdRef, 'markForCheck').and.callThrough();
      host.revealErrorsTick.set(1);
      TestBed.tick();
      expect(markForCheck).toHaveBeenCalled();
    });

    it('works with a host that has no repaint signal', () => {
      setup({}, false);
      expect(() => render(root([leaf('a')]))).not.toThrow();
    });
  });

  describe('reveal', () => {
    beforeEach(() => setup());

    it('scrolls a condition into view and flashes it', fakeAsync(() => {
      render(root([leaf('a'), leaf('b')]));
      const scroll = spyOn(HTMLElement.prototype, 'scrollIntoView');
      component.reveal(1);
      const block = fixture.nativeElement.querySelector('[id="cm-lt-root-c1"]') as HTMLElement;
      expect(scroll).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' });
      expect(block.classList).toContain('cm-lt-flash');
      tick(1500);
      expect(block.classList).not.toContain('cm-lt-flash');
    }));

    it('finds a group card by its index under a custom group id', fakeAsync(() => {
      fixture.componentRef.setInput('groupId', 'st-cond-root');
      render(root([leaf('a'), group('G', [leaf('b')])]));
      spyOn(HTMLElement.prototype, 'scrollIntoView');
      component.reveal(1);
      const card = fixture.nativeElement.querySelector('[id="st-cond-root-g1"]') as HTMLElement;
      expect(card.classList).toContain('cm-lt-flash');
      tick(1500);
    }));

    it('does nothing for an index with no node', () => {
      render(root([leaf('a')]));
      const scroll = spyOn(HTMLElement.prototype, 'scrollIntoView');
      component.reveal(5);
      expect(scroll).not.toHaveBeenCalled();
    });
  });

  describe('readers', () => {
    beforeEach(() => setup());

    it('reads the conditions array', () => {
      const tree = root([leaf('a')]);
      expect(component.conditionsOf(tree).length).toBe(1);
      expect(component.conditionsOf(null)).toBeUndefined();
    });

    it('treats a node as expanded unless ExpandNode is false', () => {
      const g = group('G');
      expect(component.isExpanded(g)).toBeTrue();
      g.get('ExpandNode').setValue(false);
      expect(component.isExpanded(g)).toBeFalse();
      expect(component.isExpanded(leaf())).toBeTrue();
      expect(component.isExpanded(null)).toBeTrue();
    });

    it('lets only a valid, complete group collapse', () => {
      const g = group('G');
      expect(component.canCollapse(g)).toBeTrue();
      expect(component.canCollapse(null)).toBeFalse();
      g.get('GroupName').setValue('');
      expect(component.canCollapse(g)).toBeFalse();
      g.get('GroupName').setValue('G');
      host.groupProblem.and.returnValue('Add a condition');
      expect(component.canCollapse(g)).toBeFalse();
    });

    it('reads the logical operator, defaulting to And', () => {
      expect(component.logicalOperatorOf(root([], 'Or'))).toBe('Or');
      expect(component.logicalOperatorOf(leaf())).toBe('And');
      expect(component.logicalOperatorOf(null)).toBe('And');
    });

    it('asks the host whether a node is a group', () => {
      expect(component.isGroupNode(group('G'))).toBeTrue();
      expect(component.isGroupNode(leaf())).toBeFalse();
    });

    it('reads NOT', () => {
      const node = leaf();
      expect(component.isNot(node)).toBeFalse();
      node.get('Not').setValue(true);
      expect(component.isNot(node)).toBeTrue();
      expect(component.isNot(null)).toBeFalse();
    });

    it('reads the group name with a fallback', () => {
      expect(component.groupNameOf(group('Risk'))).toBe('Risk');
      expect(component.groupNameOf(leaf())).toBe('Group condition');
      expect(component.groupNameOf(null)).toBe('Group condition');
    });

    it('returns a validation message only for a control', () => {
      spyOn(Utilities, 'validationError').and.returnValue('Required');
      expect(component.validationError(new FormControl())).toBe('Required');
      expect(component.validationError(null)).toBe('');
    });

    it('labels the child count', () => {
      expect(component.childCountLabel(group('G', [leaf()]))).toBe('1 condition');
      expect(component.childCountLabel(group('G', [leaf(), leaf()]))).toBe('2 conditions');
      expect(component.childCountLabel(leaf())).toBe('0 conditions');
    });

    it('allows a group within the depth limit', () => {
      expect(component.canAddGroupAt(5)).toBeTrue();
      component.maxGroupDepth = undefined;
      expect(component.canAddGroupAt(5)).toBeTrue();
      component.maxGroupDepth = 1;
      expect(component.canAddGroupAt(0)).toBeTrue();
      expect(component.canAddGroupAt(1)).toBeFalse();
    });

    it('enables drag only while editable and reorder or move is on', () => {
      expect(component.dragEnabled).toBeTrue();
      component.allowReorder = false;
      expect(component.dragEnabled).toBeFalse();
      component.allowMoveBetweenGroups = true;
      expect(component.dragEnabled).toBeTrue();
      component.readOnly = true;
      expect(component.dragEnabled).toBeFalse();
    });

    it('keeps the root at its minimum number of conditions', () => {
      const tree = root([leaf()]);
      expect(component.canDeleteLeaf(tree, 0)).toBeFalse();
      expect(component.canDeleteLeaf(tree, 1)).toBeTrue();
      (tree.get('Conditions') as FormArray).push(leaf());
      expect(component.canDeleteLeaf(tree, 0)).toBeTrue();
      expect(component.canDeleteLeaf(leaf(), 0)).toBeFalse();
    });

    it('offers Ungroup only for a group with children when ungrouping is on', () => {
      const g = group('G', [leaf()]);
      expect(component.isUngroup(g)).toBeFalse();
      component.allowUngroup = true;
      expect(component.isUngroup(g)).toBeTrue();
      expect(component.isUngroup(group('Empty'))).toBeFalse();
      expect(component.isUngroup(leaf())).toBeFalse();
    });

    it('packs drop list data', () => {
      const tree = root();
      expect(component.dropData(tree, 2)).toEqual({ node: tree, depth: 2 });
    });

    it('labels only the first root condition while read-only', () => {
      const tree = root([leaf()]);
      const child = childrenOf(tree)[0] as FormGroup;
      expect(component.leafContext(child, tree, 0, 'p', 0).leadingLabel).toBe('');
      component.readOnly = true;
      component.firstLabel = 'If';
      const context = component.leafContext(child, tree, 0, 'p-c0', 0);
      expect(context).toEqual({
        $implicit: child,
        node: child,
        parent: tree,
        index: 0,
        path: 'p-c0',
        readOnly: true,
        depth: 0,
        leadingLabel: 'If',
      });
      expect(component.leafContext(child, tree, 1, 'p', 0).leadingLabel).toBe('');
      expect(component.leafContext(child, tree, 0, 'p', 1).leadingLabel).toBe('');
    });
  });

  describe('drop predicate', () => {
    let drop: CdkDropList;
    let listElement: HTMLElement;

    beforeEach(() => {
      setup();
      listElement = document.createElement('div');
      listElement.className = 'cdk-drop-list';
      drop = { element: { nativeElement: listElement } } as CdkDropList;
    });

    it('always accepts the list a drag started in', () => {
      expect(component.canEnter({ dropContainer: drop } as CdkDrag, drop)).toBeTrue();
    });

    it('rejects another list unless moving between groups is on', () => {
      expect(component.canEnter({ dropContainer: {} } as CdkDrag, drop)).toBeFalse();
    });

    it('accepts another list before the pointer is known', () => {
      component.allowMoveBetweenGroups = true;
      expect(component.canEnter({ dropContainer: {} } as CdkDrag, drop)).toBeTrue();
    });

    it('accepts only the list under the pointer', () => {
      component.allowMoveBetweenGroups = true;
      component.onDragStarted();
      window.dispatchEvent(new MouseEvent('mousemove', { clientX: 10, clientY: 20 }));
      const inner = document.createElement('span');
      listElement.appendChild(inner);
      const fromPoint = spyOn(document, 'elementFromPoint').and.returnValue(inner);
      expect(component.canEnter({ dropContainer: {} } as CdkDrag, drop)).toBeTrue();
      expect(fromPoint).toHaveBeenCalledWith(10, 20);
      fromPoint.and.returnValue(null);
      expect(component.canEnter({ dropContainer: {} } as CdkDrag, drop)).toBeFalse();
      component.onDragEnded();
    });
  });

  describe('pointer tracking', () => {
    beforeEach(() => setup());

    it('tracks touch moves and ignores a touch with no points', () => {
      component.onDragStarted();
      const touch = new Event('touchmove');
      Object.defineProperty(touch, 'touches', { value: [{ clientX: 3, clientY: 4 }] });
      window.dispatchEvent(touch);
      expect((component as any).dragPointer).toEqual({ x: 3, y: 4 });
      const empty = new Event('touchmove');
      Object.defineProperty(empty, 'touches', { value: [] });
      window.dispatchEvent(empty);
      expect((component as any).dragPointer).toEqual({ x: 3, y: 4 });
      component.onDragEnded();
    });

    it('stops tracking when the drag ends', () => {
      component.onDragStarted();
      component.onDragEnded();
      window.dispatchEvent(new MouseEvent('mousemove', { clientX: 1, clientY: 1 }));
      expect((component as any).dragPointer).toBeNull();
    });

    it('does nothing without a window', () => {
      (component as any).document = { defaultView: null };
      component.onDragStarted();
      expect((component as any).stopPointerTracking).toBeNull();
    });

    it('stops tracking when destroyed', () => {
      const remove = spyOn(window, 'removeEventListener').and.callThrough();
      component.onDragStarted();
      fixture.destroy();
      expect(remove).toHaveBeenCalledWith('mousemove', jasmine.any(Function), true);
      expect(remove).toHaveBeenCalledWith('touchmove', jasmine.any(Function), true);
    });
  });

  describe('mutators', () => {
    let changed: jasmine.Spy;

    beforeEach(() => {
      setup();
      changed = jasmine.createSpy('treeChanged');
      component.treeChanged.subscribe(changed);
    });

    it('toggles expand and stops the click from reaching the header', () => {
      const g = group('G');
      const event = new Event('click');
      const stop = spyOn(event, 'stopPropagation');
      component.toggleExpand(g, event);
      expect(stop).toHaveBeenCalled();
      expect(g.get('ExpandNode').value).toBeFalse();
      component.toggleExpand(g);
      expect(g.get('ExpandNode').value).toBeTrue();
    });

    it('will not collapse a group that cannot collapse', () => {
      const g = group('');
      component.toggleExpand(g);
      expect(g.get('ExpandNode').value).toBeTrue();
    });

    it('tolerates a node without an expand control', () => {
      expect(() => component.toggleExpand(leaf())).not.toThrow();
      expect(() => component.toggleExpand(null)).not.toThrow();
    });

    it('sets the logical operator and reports the change', () => {
      const tree = root();
      component.setLogicalOperator(tree, 'Or');
      expect(tree.get('LogicalOperator').value).toBe('Or');
      expect(tree.dirty).toBeTrue();
      expect(changed).toHaveBeenCalled();
      expect(() => component.setLogicalOperator(null, 'Or')).not.toThrow();
    });

    it('toggles NOT only when editable and allowed', () => {
      const node = leaf();
      component.toggleNot(node);
      expect(node.get('Not').value).toBeFalse();
      component.allowNot = true;
      component.readOnly = true;
      component.toggleNot(node);
      expect(node.get('Not').value).toBeFalse();
      component.readOnly = false;
      component.toggleNot(node);
      expect(node.get('Not').value).toBeTrue();
      expect(changed).toHaveBeenCalledTimes(1);
      expect(() => component.toggleNot(null)).not.toThrow();
    });

    it('lets the host block adding a condition', () => {
      expect(component.canAddCondition()).toBeTrue();
      host.canAddCondition = () => false;
      expect(component.canAddCondition()).toBeFalse();
      const tree = root();
      component.addCondition(tree);
      expect(childrenOf(tree).length).toBe(0);
    });

    it('adds a condition from the host factory', () => {
      const tree = root();
      component.addCondition(tree);
      expect(childrenOf(tree).length).toBe(1);
      expect(host.newCondition).toHaveBeenCalledWith();
      expect(changed).toHaveBeenCalled();
      expect(() => component.addCondition(leaf())).not.toThrow();
    });

    it('adds a group seeded with one condition, named after the existing groups', () => {
      const tree = root([group('Group 1'), leaf()], 'Or');
      component.addGroup(tree);
      const added = childrenOf(tree)[2] as FormGroup;
      expect(host.newGroup).toHaveBeenCalledWith(1, 'Or');
      expect(childrenOf(added).length).toBe(1);
      expect(() => component.addGroup(leaf())).not.toThrow();
    });

    it('removes a node', () => {
      const tree = root([leaf('a'), leaf('b')]);
      component.removeAt(tree, 0);
      expect((childrenOf(tree)[0] as FormGroup).get('Name').value).toBe('b');
      expect(() => component.removeAt(leaf(), 0)).not.toThrow();
    });

    it('ungroups by moving the children into the parent in place of the group', () => {
      const a = leaf('a');
      const b = leaf('b');
      const tree = root([leaf('first'), group('G', [a, b]), leaf('last')]);
      component.ungroupAt(tree, 1);
      expect(childrenOf(tree).map((c) => c.get('Name').value)).toEqual(['first', 'a', 'b', 'last']);
      expect(changed).toHaveBeenCalled();
    });

    it('ignores an ungroup with no node at the index', () => {
      const tree = root([leaf('a')]);
      component.ungroupAt(tree, 4);
      component.ungroupAt(leaf(), 0);
      expect(childrenOf(tree).length).toBe(1);
      expect(changed).not.toHaveBeenCalled();
    });

    it('fails loudly when ungrouping a node that has no conditions', () => {
      expect(() => component.ungroupAt(root([leaf('a')]), 0)).toThrow();
    });

    it('ungroups or deletes depending on the group', () => {
      const tree = root([group('G', [leaf('a')]), group('Empty')]);
      component.allowUngroup = true;
      component.removeOrUngroup(tree, childrenOf(tree)[1] as FormGroup, 1);
      expect(childrenOf(tree).length).toBe(1);
      component.removeOrUngroup(tree, childrenOf(tree)[0] as FormGroup, 0);
      expect(childrenOf(tree).map((c) => c.get('Name')?.value)).toEqual(['a']);
    });

    it('duplicates a condition after itself', () => {
      const tree = root([leaf('a'), leaf('b')]);
      component.duplicateAt(tree, 0);
      expect(childrenOf(tree).map((c) => c.get('Name').value)).toEqual(['a', 'a', 'b']);
      expect(host.newCondition).toHaveBeenCalledWith({ Name: 'a', Not: false });
    });

    it('duplicates when the host says the condition is complete', () => {
      host.leafComplete = () => true;
      const tree = root([leaf('a')]);
      component.duplicateAt(tree, 0);
      expect(childrenOf(tree).length).toBe(2);
    });

    it('will not duplicate an incomplete or missing condition', () => {
      host.leafComplete = () => false;
      const tree = root([leaf('a')]);
      component.duplicateAt(tree, 0);
      component.duplicateAt(tree, 3);
      component.duplicateAt(leaf(), 0);
      expect(childrenOf(tree).length).toBe(1);
      expect(changed).not.toHaveBeenCalled();
    });
  });

  describe('dropCondition', () => {
    let rejected: jasmine.Spy;

    beforeEach(() => {
      setup();
      rejected = jasmine.createSpy('moveRejected');
      component.moveRejected.subscribe(rejected);
    });

    const names = (node: FormGroup): string[] =>
      childrenOf(node).map((c) => c.get('Name')?.value ?? c.get('GroupName').value);

    it('ignores drops while read-only', () => {
      const tree = root([leaf('a'), leaf('b')]);
      component.readOnly = true;
      component.dropCondition(dropEvent({ node: tree, depth: 0 }, { node: tree, depth: 0 }, 0, 1, true));
      expect(names(tree)).toEqual(['a', 'b']);
    });

    it('reorders within one list', () => {
      const tree = root([leaf('a'), leaf('b'), leaf('c')]);
      component.dropCondition(dropEvent({ node: tree, depth: 0 }, { node: tree, depth: 0 }, 0, 2, true));
      expect(names(tree)).toEqual(['b', 'c', 'a']);
      expect(tree.dirty).toBeTrue();
    });

    it('does not reorder onto the same index or when reorder is off', () => {
      const tree = root([leaf('a'), leaf('b')]);
      component.dropCondition(dropEvent({ node: tree, depth: 0 }, { node: tree, depth: 0 }, 1, 1, true));
      component.allowReorder = false;
      component.dropCondition(dropEvent({ node: tree, depth: 0 }, { node: tree, depth: 0 }, 0, 1, true));
      expect(names(tree)).toEqual(['a', 'b']);
      expect(tree.dirty).toBeFalse();
    });

    it('fails loudly when reordering a node that has no conditions', () => {
      const bare = leaf('a');
      expect(() =>
        component.dropCondition(dropEvent({ node: bare, depth: 0 }, { node: bare, depth: 0 }, 0, 1, true))
      ).toThrow();
    });

    it('does not move between lists unless allowed', () => {
      const target = group('G');
      const tree = root([leaf('a'), target]);
      component.dropCondition(dropEvent({ node: tree, depth: 0 }, { node: target, depth: 1 }, 0, 0));
      expect(names(tree)).toEqual(['a', 'G']);
    });

    describe('between lists', () => {
      beforeEach(() => (component.allowMoveBetweenGroups = true));

      it('moves a condition into another group', () => {
        const target = group('G', [leaf('x')]);
        const tree = root([leaf('a'), target]);
        component.dropCondition(dropEvent({ node: tree, depth: 0 }, { node: target, depth: 1 }, 0, 1));
        expect(names(tree)).toEqual(['G']);
        expect(names(target)).toEqual(['x', 'a']);
        expect(tree.dirty).toBeTrue();
        expect(rejected).not.toHaveBeenCalled();
      });

      it('ignores a drop with no node at the source index', () => {
        const target = group('G');
        const tree = root([target]);
        component.dropCondition(dropEvent({ node: tree, depth: 0 }, { node: target, depth: 1 }, 7, 0));
        component.dropCondition(dropEvent({ node: leaf(), depth: 0 }, { node: target, depth: 1 }, 0, 0));
        expect(rejected).not.toHaveBeenCalled();
        expect(names(target)).toEqual([]);
      });

      it('rejects a group dropped into itself or its own descendant', () => {
        const inner = group('Inner');
        const outer = group('Outer', [inner]);
        const tree = root([outer]);
        component.dropCondition(dropEvent({ node: tree, depth: 0 }, { node: outer, depth: 1 }, 0, 0));
        component.dropCondition(dropEvent({ node: tree, depth: 0 }, { node: inner, depth: 2 }, 0, 0));
        expect(rejected).toHaveBeenCalledTimes(2);
        expect(names(tree)).toEqual(['Outer']);
      });

      it('rejects a move that would nest groups past the depth limit', () => {
        const moving = group('Moving', [group('Nested', [leaf('n')])]);
        const target = group('Target');
        const tree = root([moving, target]);
        component.maxGroupDepth = 2;
        component.dropCondition(dropEvent({ node: tree, depth: 0 }, { node: target, depth: 1 }, 0, 0));
        expect(rejected).toHaveBeenCalled();
        component.maxGroupDepth = 3;
        component.dropCondition(dropEvent({ node: tree, depth: 0 }, { node: target, depth: 1 }, 0, 0));
        expect(names(target)).toEqual(['Moving']);
      });

      it('treats an undefined depth limit as unlimited', () => {
        const target = group('Target');
        const tree = root([group('Moving', [group('Nested')]), target]);
        component.maxGroupDepth = undefined;
        component.dropCondition(dropEvent({ node: tree, depth: 0 }, { node: target, depth: 5 }, 0, 0));
        expect(names(target)).toEqual(['Moving']);
      });

      it('counts a group without conditions as one level', () => {
        const target = group('Target');
        const bare = new FormGroup({ IsGroup: new FormControl(true), GroupName: new FormControl('Bare') });
        const tree = root([bare, target]);
        component.maxGroupDepth = 1;
        component.dropCondition(dropEvent({ node: tree, depth: 0 }, { node: target, depth: 1 }, 0, 0));
        expect(rejected).toHaveBeenCalled();
      });

      it('lets the host veto or allow a move', () => {
        const target = group('Target');
        const tree = root([leaf('a'), leaf('b'), target]);
        host.canMove = jasmine.createSpy('canMove').and.returnValue(false);
        component.dropCondition(dropEvent({ node: tree, depth: 0 }, { node: target, depth: 1 }, 0, 0));
        expect(host.canMove).toHaveBeenCalledWith(childrenOf(tree)[0] as FormGroup, target, 1);
        expect(rejected).toHaveBeenCalled();
        (host.canMove as jasmine.Spy).and.returnValue(true);
        component.dropCondition(dropEvent({ node: tree, depth: 0 }, { node: target, depth: 1 }, 0, 0));
        expect(names(target)).toEqual(['a']);
      });
    });
  });

  describe('condition menu', () => {
    beforeEach(() => setup());

    it('lists Duplicate and Delete by default', () => {
      expect(component.conditionMenuItems(true)).toEqual([
        { text: 'Duplicate', icon: 'pi si-copy', key: 'Duplicate', disabled: false },
        { text: 'Delete', icon: 'pi si-trash-2', key: 'Delete', disabled: false },
      ]);
    });

    it('disables Delete when the condition cannot be deleted', () => {
      expect(component.conditionMenuItems(false).find((i: any) => i.key === 'Delete')).toEqual(
        jasmine.objectContaining({ disabled: true })
      );
    });

    it('disables Duplicate for an incomplete condition', () => {
      host.leafComplete = (node: FormGroup) => !!node.get('Name').value;
      expect((component.conditionMenuItems(true, leaf('')) as any[])[0].disabled).toBeTrue();
      expect((component.conditionMenuItems(true, leaf('a')) as any[])[0].disabled).toBeFalse();
    });

    it('leaves Duplicate enabled when the host does not check completeness', () => {
      expect((component.conditionMenuItems(true, leaf('')) as any[])[0].disabled).toBeFalse();
    });

    it('omits Duplicate when duplication is off', () => {
      component.allowDuplicate = false;
      expect(component.conditionMenuItems(true).map((i: any) => i.key)).toEqual(['Delete']);
    });

    it('offers Apply / Remove NOT in the menu when NOT lives there', () => {
      component.notInMenu = true;
      expect(component.conditionMenuItems(true).map((i: any) => i.key)).toEqual(['Duplicate', 'Delete']);
      component.allowNot = true;
      const negated = leaf();
      negated.get('Not').setValue(true);
      expect((component.conditionMenuItems(true, leaf()) as any[])[1].text).toBe('Apply NOT');
      expect((component.conditionMenuItems(true, negated) as any[])[1].text).toBe('Remove NOT');
    });

    it('runs the chosen action', () => {
      const tree = root([leaf('a'), leaf('b')]);
      component.allowNot = true;
      component.onConditionMenu(tree, 0, 'Duplicate');
      expect(childrenOf(tree).length).toBe(3);
      component.onConditionMenu(tree, 0, 'ToggleNot');
      expect(childrenOf(tree)[0].get('Not').value).toBeTrue();
      component.onConditionMenu(tree, 0, 'Delete');
      expect(childrenOf(tree).length).toBe(2);
      component.onConditionMenu(tree, 0, 'Unknown');
      expect(childrenOf(tree).length).toBe(2);
    });
  });

  describe('rendering', () => {
    beforeEach(() => setup());

    it('renders leaves, a group card and its add buttons', () => {
      render(root([leaf('a'), group('G', [leaf('b')])]));
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('[id="cm-lt-root-c0"]')).not.toBeNull();
      expect(el.querySelector('[id="cm-lt-root-g1"]')).not.toBeNull();
      expect(el.querySelector('[id="cm-lt-root-g1-c0"]')).not.toBeNull();
      expect(el.querySelector(`[data-testid="${LogicTreeTestIds.addConditionBtn}"]`)).not.toBeNull();
    });

    it('shows the NOT badge instead of the toggle when NOT lives in the menu', () => {
      const negated = leaf('a');
      negated.get('Not').setValue(true);
      component.allowNot = true;
      component.notInMenu = true;
      render(root([negated]));
      expect(fixture.nativeElement.querySelector('.cm-lt-not-badge')).not.toBeNull();
      expect(fixture.nativeElement.querySelector('.cm-lt-not-strip')).toBeNull();
    });

    it('hides the editing chrome while read-only', () => {
      component.readOnly = true;
      render(root([leaf('a'), group('G', [leaf('b')])]));
      expect(fixture.nativeElement.querySelector('.cm-lt-menu-strip')).toBeNull();
      expect(fixture.nativeElement.querySelector('.cm-lt-group-add')).toBeNull();
      expect(fixture.nativeElement.querySelector('.cm-lt-group-name').textContent.trim()).toBe('G');
    });
  });
});
