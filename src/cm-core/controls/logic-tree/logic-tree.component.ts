import { CommonModule, DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  effect,
  ElementRef,
  EventEmitter,
  inject,
  Input,
  NgZone,
  Output,
  TemplateRef,
} from '@angular/core';
import { AbstractControl, FormArray, FormGroup, ReactiveFormsModule } from '@angular/forms';
import {
  CdkDrag,
  CdkDragDrop,
  CdkDropList,
  CdkDropListGroup,
  DragDropModule,
  moveItemInArray,
} from '@angular/cdk/drag-drop';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { SymplBindingModule, SymplFormBindingModule } from '@symplr-ux/alloy-ng';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { LOGIC_TREE_HOST, LOGICAL_AND, LogicTreeHost } from './logic-tree-host';
import { LogicOperatorComponent } from './logic-operator/logic-operator.component';
import { LogicPillComponent } from './logic-pill/logic-pill.component';
import { LogicTreeTestIds } from './logic-tree.testids';

/** Context handed to the screen's `leafTemplate` for every leaf node. */
export interface LogicTreeLeafContext {
  $implicit: FormGroup;
  node: FormGroup;
  parent: FormGroup;
  index: number;
  path: string;
  readOnly: boolean;
  depth: number;
  leadingLabel: string;
}

/** Payload of a drop list: the node whose `Conditions` the list renders, and its depth. */
interface DropListData {
  node: FormGroup;
  depth: number;
}

/**
 * A generic, recursive condition tree, lifted from the Form Designer rule builder's `cm-fd-logic-group`.
 *
 * Everything screen-specific goes through `LOGIC_TREE_HOST` (node factories, the group check, the repaint
 * signal) and through `leafTemplate` (the leaf body). Behaviour beyond what FD has is **opt-in**, and the
 * defaults reproduce FD exactly, so FD can switch to this component without a behaviour change:
 *
 * | Input | Default (FD) | What it does |
 * |---|---|---|
 * | `maxGroupDepth` | `null` (unlimited) | deepest level a group may be created or moved to |
 * | `allowNot` | `false` | NOT toggle on every leaf and group, writing the node's `Not` control |
 * | `allowMoveBetweenGroups` | `false` | connected drop lists; a move that would exceed `maxGroupDepth` is vetoed |
 * | `allowUngroup` | `false` | a group with children shows Ungroup (children move up) instead of Delete |
 * | `showConnectors` | `true` | AND/OR connective above each non-first sibling |
 * | `allowDuplicate` | `true` | Duplicate in the leaf kebab |
 * | `allowReorder` | `true` | drag-reorder within a sibling set |
 * | `minRootConditions` | `1` | the root keeps at least this many children (FD's last-condition guard) |
 * | `testIdPrefix` | `'logic-tree'` | prefix of every test id (FD keeps `'logic-group'`) |
 *
 * Recursion is done with a self-referencing `ng-template`, so one instance owns the whole subtree and every
 * mutator takes the node it operates on.
 */
@Component({
  standalone: true,
  selector: 'cm-logic-tree',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    DragDropModule,
    TooltipModule,
    SymplBindingModule,
    SymplFormBindingModule,
    CmCoreModule,
    LogicOperatorComponent,
    LogicPillComponent,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  // On the host, not a template wrapper: the recursive `ng-template`s are declared outside any wrapper element, and an
  // embedded view injects from where it is declared, so a wrapper's group would never reach their drop lists.
  hostDirectives: [CdkDropListGroup],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './logic-tree.component.html',
  styleUrls: ['./logic-tree.component.scss'],
})
export class LogicTreeComponent {
  /** The root node. It renders as a bare list (no card, no header). */
  @Input() group: FormGroup;
  @Input() readOnly: boolean = false;
  /** Id prefix for the group cards (`scrollIntoView` targets). */
  @Input() groupId: string = 'cm-lt-root';
  /** The screen's leaf body; context is `LogicTreeLeafContext`. */
  @Input() leafTemplate: TemplateRef<LogicTreeLeafContext>;
  /** Label above the first root condition while editing. */
  @Input() firstLabel: string = 'When';

  @Input() maxGroupDepth: number | null = null;
  @Input() allowNot: boolean = false;
  @Input() allowMoveBetweenGroups: boolean = false;
  @Input() allowUngroup: boolean = false;
  @Input() showConnectors: boolean = true;
  @Input() allowDuplicate: boolean = true;
  /** Moves the leaf NOT toggle into the kebab (Apply NOT / Remove NOT); the card shows a read-only NOT badge while set. */
  @Input() notInMenu: boolean = false;
  @Input() allowReorder: boolean = true;
  @Input() minRootConditions: number = 1;
  /** Show each group's `groupProblem` message under its header (after a blocked save). */
  @Input() showGroupProblems: boolean = false;

  /** Bubbles up whenever the tree's shape or an operator changes. */
  @Output() treeChanged = new EventEmitter<void>();
  /** A drag the depth rule vetoes (e.g. a group dropped into a group). */
  @Output() moveRejected = new EventEmitter<void>();

  @Input() set testIdPrefix(prefix: string) {
    this.testIds = Object.fromEntries(
      Object.entries(LogicTreeTestIds).map(([key, id]) => [key, id.replace(/^logic-tree/, prefix || 'logic-tree')])
    );
  }

  testIds: Readonly<Record<string, string>> = LogicTreeTestIds;

  protected readonly host: LogicTreeHost = inject(LOGIC_TREE_HOST);
  private readonly cdRef = inject(ChangeDetectorRef);
  private readonly document = inject(DOCUMENT);
  private readonly zone = inject(NgZone);
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private dragPointer: { x: number; y: number } | null = null;
  private stopPointerTracking: (() => void) | null = null;

  constructor() {
    // A blocked save re-expands groups holding a problem; that emits nothing into this OnPush view.
    effect(() => {
      this.host.revealErrorsTick?.();
      this.cdRef.markForCheck();
    });
    inject(DestroyRef).onDestroy(() => this.onDragEnded());
  }

  // -------------------------------------------------------------------------------------------
  // Readers
  // -------------------------------------------------------------------------------------------

  public reveal(index: number): void {
    const el = this.elementRef.nativeElement.querySelector<HTMLElement>(
      `[id="${this.groupId}-c${index}"], [id="${this.groupId}-g${index}"]`
    );
    if (!el) {
      return;
    }
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.add('cm-lt-flash');
    setTimeout(() => el.classList.remove('cm-lt-flash'), 1500);
  }

  public conditionsOf(node: FormGroup): FormArray {
    return node?.get('Conditions') as FormArray;
  }

  public isExpanded(node: FormGroup): boolean {
    return node?.get('ExpandNode')?.value !== false;
  }

  /** A group collapses only while it is valid, so collapsing never hides the errors to fix. */
  public canCollapse(node: FormGroup): boolean {
    return !!node && !node.invalid && !this.host.groupProblem(node);
  }

  public logicalOperatorOf(node: FormGroup): string {
    return (node?.get('LogicalOperator')?.value as string) || LOGICAL_AND;
  }

  public isGroupNode(node: FormGroup): boolean {
    return this.host.isGroup(node);
  }

  public isNot(node: FormGroup): boolean {
    return node?.get('Not')?.value === true;
  }

  public groupNameOf(node: FormGroup): string {
    return (node?.get('GroupName')?.value as string) || 'Group condition';
  }

  public validationError(field: AbstractControl | null): string | boolean {
    return field ? Utilities.validationError(field) : '';
  }

  public childCountLabel(node: FormGroup): string {
    const count = this.conditionsOf(node)?.length ?? 0;
    return `${count} ${count === 1 ? 'condition' : 'conditions'}`;
  }

  /** A group can be added under a node at `depth` while the new group (at `depth + 1`) stays in range. */
  public canAddGroupAt(depth: number): boolean {
    return this.maxGroupDepth === null || this.maxGroupDepth === undefined || depth + 1 <= this.maxGroupDepth;
  }

  public get dragEnabled(): boolean {
    return !this.readOnly && (this.allowReorder || this.allowMoveBetweenGroups);
  }

  public canDeleteLeaf(node: FormGroup, depth: number): boolean {
    return depth > 0 || (this.conditionsOf(node)?.length ?? 0) > this.minRootConditions;
  }

  /** Ungroup when a group still holds children and ungrouping is enabled; otherwise Delete. */
  public isUngroup(node: FormGroup): boolean {
    return this.allowUngroup && (this.conditionsOf(node)?.length ?? 0) > 0;
  }

  public dropData(node: FormGroup, depth: number): DropListData {
    return { node, depth };
  }

  public readonly canEnter = (drag: CdkDrag, drop: CdkDropList): boolean => {
    if (drag.dropContainer === drop) {
      return true;
    }
    if (!this.allowMoveBetweenGroups) {
      return false;
    }
    if (!this.dragPointer) {
      return true;
    }
    const under = this.document.elementFromPoint(this.dragPointer.x, this.dragPointer.y);
    return under?.closest('.cdk-drop-list') === drop.element.nativeElement;
  };

  /** Window capture runs before the CDK's document listener, so `canEnter` sees the current pointer. */
  public onDragStarted(): void {
    this.onDragEnded();
    const view = this.document.defaultView;
    if (!view) {
      return;
    }
    const track = (event: MouseEvent | TouchEvent): void => {
      const point = 'touches' in event ? event.touches[0] : event;
      if (point) {
        this.dragPointer = { x: point.clientX, y: point.clientY };
      }
    };
    this.zone.runOutsideAngular(() => {
      view.addEventListener('mousemove', track, true);
      view.addEventListener('touchmove', track, true);
    });
    this.stopPointerTracking = () => {
      view.removeEventListener('mousemove', track, true);
      view.removeEventListener('touchmove', track, true);
    };
  }

  public onDragEnded(): void {
    this.stopPointerTracking?.();
    this.stopPointerTracking = null;
    this.dragPointer = null;
  }

  public leafContext(
    child: FormGroup,
    parent: FormGroup,
    index: number,
    path: string,
    depth: number
  ): LogicTreeLeafContext {
    return {
      $implicit: child,
      node: child,
      parent,
      index,
      path,
      readOnly: this.readOnly,
      depth,
      leadingLabel: this.readOnly && depth === 0 && index === 0 ? this.firstLabel : '',
    };
  }

  // -------------------------------------------------------------------------------------------
  // Mutators
  // -------------------------------------------------------------------------------------------

  /** Writes the node's control, not a local flag. Not a form edit, so it does not dirty the form. */
  public toggleExpand(node: FormGroup, event?: Event): void {
    event?.stopPropagation();
    const control = node?.get('ExpandNode');
    if (this.isExpanded(node) && !this.canCollapse(node)) {
      return;
    }
    control?.setValue(control?.value === false);
  }

  /** One connective per sibling set: rewrite the parent's control. */
  public setLogicalOperator(node: FormGroup, operator: string): void {
    node?.get('LogicalOperator')?.setValue(operator);
    this.touch(node);
  }

  public toggleNot(node: FormGroup): void {
    if (this.readOnly || !this.allowNot) {
      return;
    }
    node?.get('Not')?.setValue(!this.isNot(node));
    this.touch(node);
  }

  public canAddCondition(): boolean {
    return this.host.canAddCondition?.() ?? true;
  }

  public addCondition(node: FormGroup): void {
    if (!this.canAddCondition()) {
      return;
    }
    this.conditionsOf(node)?.push(this.host.newCondition());
    this.touch(node);
  }

  /** Adds a group, pre-seeded with one empty condition so it is never born failing the empty-group check. */
  public addGroup(node: FormGroup): void {
    const nested = this.newGroup(node);
    (nested.get('Conditions') as FormArray).push(this.host.newCondition());
    this.conditionsOf(node)?.push(nested);
    this.touch(node);
  }

  public removeAt(node: FormGroup, index: number): void {
    this.conditionsOf(node)?.removeAt(index);
    this.touch(node);
  }

  /** Moves a group's children up into its parent, in place of the group. */
  public ungroupAt(parent: FormGroup, index: number): void {
    const groupNode = this.conditionsOf(parent)?.at(index) as FormGroup;
    if (!groupNode) {
      return;
    }
    const children = [...(this.conditionsOf(groupNode)?.controls ?? [])];
    this.conditionsOf(groupNode).clear();
    this.conditionsOf(parent).removeAt(index);
    children.forEach((c, i) => this.conditionsOf(parent).insert(index + i, c));
    this.touch(parent);
  }

  public removeOrUngroup(parent: FormGroup, groupNode: FormGroup, index: number): void {
    if (this.isUngroup(groupNode)) {
      this.ungroupAt(parent, index);
    } else {
      this.removeAt(parent, index);
    }
  }

  /** Clones the child's raw value (so a disabled control's data is not dropped) into a fresh node. */
  public duplicateAt(node: FormGroup, index: number): void {
    const child = this.conditionsOf(node)?.at(index) as FormGroup;
    if (!child || this.host.leafComplete?.(child) === false) {
      return;
    }
    this.conditionsOf(node)?.insert(index + 1, this.host.newCondition(child.getRawValue()));
    this.touch(node);
  }

  /** Reorder within one sibling set, or (with `allowMoveBetweenGroups`) move to another set. */
  public dropCondition(event: CdkDragDrop<DropListData>): void {
    if (this.readOnly) {
      return;
    }
    const target = event.container.data;
    const source = event.previousContainer.data;
    if (event.previousContainer === event.container) {
      if (!this.allowReorder || event.previousIndex === event.currentIndex) {
        return;
      }
      const conditions = this.conditionsOf(target.node);
      const controls = [...(conditions?.controls ?? [])];
      moveItemInArray(controls, event.previousIndex, event.currentIndex);
      conditions.clear();
      controls.forEach((c) => conditions.push(c));
      this.touch(target.node);
      return;
    }
    if (!this.allowMoveBetweenGroups) {
      return;
    }
    const moved = this.conditionsOf(source.node)?.at(event.previousIndex) as FormGroup;
    if (!moved) {
      return;
    }
    const tooDeep =
      this.maxGroupDepth !== null &&
      this.maxGroupDepth !== undefined &&
      target.depth + this.groupLevels(moved) > this.maxGroupDepth;
    if (
      moved === target.node ||
      this.containsNode(moved, target.node) ||
      tooDeep ||
      (this.host.canMove && !this.host.canMove(moved, target.node, target.depth))
    ) {
      this.moveRejected.emit();
      return;
    }
    this.conditionsOf(source.node).removeAt(event.previousIndex);
    this.conditionsOf(target.node).insert(event.currentIndex, moved);
    source.node.markAsDirty();
    this.touch(target.node);
  }

  public conditionMenuItems(canDelete: boolean, child?: FormGroup): Array<{}> {
    const items: Array<{}> = [];
    if (this.allowDuplicate) {
      items.push({
        text: 'Duplicate',
        icon: 'pi si-copy',
        key: 'Duplicate',
        disabled: !!child && this.host.leafComplete?.(child) === false,
      });
    }
    if (this.notInMenu && this.allowNot) {
      items.push({ text: this.isNot(child) ? 'Remove NOT' : 'Apply NOT', icon: 'pi si-minus-circle', key: 'ToggleNot' });
    }
    items.push({ text: 'Delete', icon: 'pi si-trash-2', key: 'Delete', disabled: !canDelete });
    return items;
  }

  public onConditionMenu(node: FormGroup, index: number, key: string): void {
    if (key === 'Duplicate') {
      this.duplicateAt(node, index);
    } else if (key === 'ToggleNot') {
      this.toggleNot(this.conditionsOf(node)?.at(index) as FormGroup);
    } else if (key === 'Delete') {
      this.removeAt(node, index);
    }
  }

  private newGroup(parent: FormGroup): FormGroup {
    const existingGroups = (this.conditionsOf(parent)?.controls ?? []).filter((c) =>
      this.isGroupNode(c as FormGroup)
    ).length;
    return this.host.newGroup(existingGroups, this.logicalOperatorOf(parent));
  }

  private containsNode(ancestor: FormGroup, node: FormGroup): boolean {
    return (this.conditionsOf(ancestor)?.controls ?? []).some(
      (child) => child === node || this.containsNode(child as FormGroup, node)
    );
  }

  private groupLevels(node: FormGroup): number {
    if (!this.isGroupNode(node)) {
      return 0;
    }
    const children = (this.conditionsOf(node)?.controls ?? []) as FormGroup[];
    return 1 + Math.max(0, ...children.map((child) => this.groupLevels(child)));
  }

  private touch(node: FormGroup): void {
    node?.markAsDirty();
    this.treeChanged.emit();
    this.cdRef.markForCheck();
  }
}
