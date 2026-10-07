import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  effect,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';
import { AbstractControl, FormArray, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { SymplBindingModule, SymplFormBindingModule } from '@symplr-ux/alloy-ng';
import { FocusCriteriaDefnCriteria, RuleOperator, UserFormDefnRuleCondition } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { LOGICAL_AND, RulesTabService } from 'src/cm-services/core/rules-tab.service';
import { LogicBlockComponent } from '../logic-block/logic-block.component';
import { LogicOperatorComponent } from '../logic-operator/logic-operator.component';
import { LogicPillComponent } from '../logic-pill/logic-pill.component';
import { LogicGroupTestIds } from './logic-group.testids';

/**
 * A **group** of sibling conditions — recursive, because the legacy condition tree is.
 *
 * This component renders one `UserFormDefnRuleCondition` whose `Operator` is `Group`: a header (name +
 * collapse toggle + add/delete affordances) and a body of children, each child being either a leaf
 * (`cm-fd-logic-block`) or another group.
 *
 * Recursion is done inside the template with a self-referencing `ng-template` + `ngTemplateOutlet`
 * rather than by nesting the component in itself. That keeps the group chrome defined once (instead of
 * once per supported nesting level) and avoids a standalone component having to appear in its own
 * `imports`. The consequence is that **every mutator takes the group it operates on as an argument** —
 * one component instance now owns the whole subtree, so `this.group` is only the root of it.
 *
 * Two invariants it owns, both from legacy:
 *  - **`ExpandNode` is persisted, not view state.** Collapsing a group and saving must round-trip, so the
 *    toggle writes to the form control rather than to a local boolean (D-13).
 *  - **`LogicalOperator` is per junction (D-16).** Every condition owns its own `LogicalOperator`; the
 *    connective rendered above a non-first sibling reads and writes *that* sibling's control, so
 *    `A And B Or C` is representable. The root's own operator is derived on save (`rules-tab.service`).
 */
@Component({
  standalone: true,
  selector: 'cm-fd-logic-group',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    DragDropModule,
    TooltipModule,
    CmCoreModule,
    SymplBindingModule,
    SymplFormBindingModule,
    LogicBlockComponent,
    LogicOperatorComponent,
    LogicPillComponent,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './logic-group.component.html',
  styleUrls: ['./logic-group.component.scss'],
})
export class LogicGroupComponent {
  /** The root group condition `FormGroup` (its `Operator` is `RuleOperator.Group`). */
  @Input() group: FormGroup;
  @Input() criteria: FocusCriteriaDefnCriteria[] = [];
  @Input() eventType: string = '';
  @Input() readOnly: boolean = false;
  /** Id prefix for the nodes D-22's `scrollIntoView` targets. */
  @Input() groupId: string = 'cm-fd-root';

  /** Bubbles up whenever the tree's shape changes, so the pane can re-run validity + mark dirty. */
  @Output() treeChanged = new EventEmitter<void>();

  public readonly ruleOperator = RuleOperator;
  readonly testIds: Readonly<Record<string, string>> = LogicGroupTestIds;

  constructor(
    public rulesTabService: RulesTabService,
    private cdRef: ChangeDetectorRef
  ) {
    // A blocked Done re-expands groups holding a problem and marks the rule touched; neither emits into this
    // OnPush view, so repaint on the builder's reveal signal — otherwise a re-expanded group stays closed.
    effect(() => {
      this.rulesTabService.revealErrorsTick();
      this.cdRef.markForCheck();
    });
  }

  // -------------------------------------------------------------------------------------------
  // Readers — all take the node, because one instance renders the whole subtree.
  // -------------------------------------------------------------------------------------------

  public conditionsOf(node: FormGroup): FormArray {
    return node?.get('Conditions') as FormArray;
  }

  public isExpanded(node: FormGroup): boolean {
    return node?.get('ExpandNode')?.value !== false;
  }

  /** A group may only collapse while everything in it (its `GroupName` and every descendant condition)
   * is valid — collapsing an invalid group would hide the very errors the user has to fix. Expanding is
   * never blocked, so a group persisted collapsed can always be reopened. Two checks, because a condition's
   * mandatory Field name / Condition / Value are enforced by the legacy gate, not by control validators. */
  public canCollapse(node: FormGroup): boolean {
    return !!node && !node.invalid && !this.rulesTabService.getGroupBlockMessage(node);
  }

  public logicalOperatorOf(node: FormGroup): string {
    return (node?.get('LogicalOperator')?.value as string) || LOGICAL_AND;
  }

  public isGroupNode(node: FormGroup): boolean {
    return node?.get('Operator')?.value === RuleOperator.Group;
  }

  public groupNameOf(node: FormGroup): string {
    return (node?.get('GroupName')?.value as string) || 'Group condition';
  }

  /** Message for a control's first error (e.g. `GroupName`'s `invalidCacheCharacters`), same as logic-block. */
  // `string` (not `Utilities.validationError`'s loose `string | boolean`), so a template interpolation can
  // never render a boolean as the text "true" / "false".
  public validationError(field: AbstractControl | null): string {
    const message = field ? Utilities.validationError(field) : '';
    return typeof message === 'string' ? message : '';
  }

  /** Read-only header summary: `n conditions`. */
  public childCountLabel(node: FormGroup): string {
    const count = this.conditionsOf(node)?.length ?? 0;
    return `${count} ${count === 1 ? 'condition' : 'conditions'}`;
  }

  // -------------------------------------------------------------------------------------------
  // Mutators
  // -------------------------------------------------------------------------------------------

  /** D-13 — writes the persisted control, not a local flag, so the collapse survives save/reload. */
  public toggleExpand(node: FormGroup, event?: Event): void {
    // In View mode the whole logic area is a click-to-Edit target (`rule-builder.onLogicClick`). The
    // chevron only expands/collapses, so its click must not bubble up and flip the pane into Edit.
    event?.stopPropagation();
    const control = node?.get('ExpandNode');
    if (this.isExpanded(node) && !this.canCollapse(node)) {
      return;
    }
    control?.setValue(control?.value === false);
    // Deliberately NOT `markAsDirty()`: a user who only collapsed a node to read it has not edited the
    // rule, and dirtying the form would spring the unsaved-changes gate on them for a no-op.
  }

  /** Per-junction connective (D-16) — rewrites only the condition the connective precedes. */
  public setLogicalOperator(node: FormGroup, operator: string): void {
    node?.get('LogicalOperator')?.setValue(operator);
    this.touch(node);
  }

  public addCondition(node: FormGroup): void {
    this.conditionsOf(node)?.push(this.rulesTabService.buildConditionGroup());
    this.touch(node);
  }

  /** Adds a nested group, pre-seeded with one empty condition so it can never be born already failing
   * legacy's "a group condition must have children" check. */
  public addGroup(node: FormGroup): void {
    const nested = this.newGroup(node);
    (nested.get('Conditions') as FormArray).push(this.rulesTabService.buildConditionGroup());
    this.conditionsOf(node)?.push(nested);
    this.touch(node);
  }

  public removeAt(node: FormGroup, index: number): void {
    this.conditionsOf(node)?.removeAt(index);
    this.touch(node);
  }

  /** Prototype-parity Duplicate (the condition kebab's first item): clones the child's *value*, not the
   * `FormGroup`, and rebuilds a fresh group from it so the copy shares no control references with the
   * original. The clone is inserted directly after its source, matching how the prototype's row menu
   * duplicates in place. `getRawValue()` (not `.value`) so a disabled control's data isn't dropped from
   * the copy — the CF-018 / CF-027 silent-data-loss guard applies to cloning too. A condition with any
   * validation error is not cloned (see {@link canDuplicate}) — the error is fixed rather than copied. */
  public duplicateAt(node: FormGroup, index: number): void {
    const child = this.conditionsOf(node)?.at(index) as FormGroup;
    if (!child || !this.canDuplicate(child)) {
      return;
    }
    const clone = this.rulesTabService.buildConditionGroup(
      child.getRawValue() as UserFormDefnRuleCondition
    );
    this.conditionsOf(node)?.insert(index + 1, clone);
    this.touch(node);
  }

  /** Prototype-parity drag-reorder within a sibling set. Reorder is pure presentation of evaluation
   * order — `Conditions` is positional, and each condition carries its own connective (D-16), so a moved
   * item takes its connective with it. Rebuilds the array in the new order because `FormArray`
   * has no in-place move. */
  public dropCondition(node: FormGroup, event: CdkDragDrop<unknown>): void {
    if (this.readOnly || event.previousIndex === event.currentIndex) {
      return;
    }
    const conditions = this.conditionsOf(node);
    const controls = [...(conditions?.controls ?? [])];
    moveItemInArray(controls, event.previousIndex, event.currentIndex);
    conditions.clear();
    controls.forEach((c) => conditions.push(c));
    this.touch(node);
  }

  /** The condition kebab menu (prototype parity — Duplicate + Delete). `canDelete` mirrors the template's
   * last-remaining-condition guard so the menu never offers a delete the tree can't honour; `canDuplicate`
   * is {@link canDuplicate} — off while the condition has any validation error. */
  public conditionMenuItems(canDelete: boolean, canDuplicate: boolean = true): Array<{}> {
    return [
      { text: 'Duplicate', icon: 'pi si-copy', key: 'Duplicate', disabled: !canDuplicate },
      { text: 'Delete', icon: 'pi si-trash-2', key: 'Delete', disabled: !canDelete },
    ];
  }

  /** Whether a condition may be duplicated: only when it has no validation error of either kind — an
   * Angular validator failure (`invalid`, e.g. `invalidCacheCharacters` on a value) **or** a failing
   * mandatory check (Field name / Condition / Value), which the condition gate enforces rather than a
   * control validator, so `invalid` alone never reflects it. Copying either would hand the user a second
   * condition carrying the same error. */
  public canDuplicate(child: FormGroup): boolean {
    return !!child && !child.invalid && !this.rulesTabService.getGroupBlockMessage(child);
  }

  public onConditionMenu(node: FormGroup, index: number, key: string): void {
    if (key === 'Duplicate') {
      this.duplicateAt(node, index);
    } else if (key === 'Delete') {
      this.removeAt(node, index);
    }
  }

  // `groupChildAt` (the per-condition folder button that wrapped a single condition in a new group in
  // place) was dropped for prototype parity — grouping is now only via the builder header's `Add
  // grouping`, matching `RuleDetailPanel.tsx`.

  private newGroup(parent: FormGroup): FormGroup {
    const existingGroups = (this.conditionsOf(parent)?.controls ?? []).filter((c) =>
      this.isGroupNode(c as FormGroup)
    ).length;
    return this.rulesTabService.buildGroupCondition(existingGroups);
  }

  private touch(node: FormGroup): void {
    node?.markAsDirty();
    this.treeChanged.emit();
  }
}
